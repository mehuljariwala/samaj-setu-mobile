-- ---------------------------------------------------------------------------
-- One message from the samaj to every family, on their phones.
--
-- The samaj asked on 2026-12-12: "આપને કોઈ સિંગલ મેસેજ કરવો હોય તો એ તમામ
-- છોકરા અને છોકરીઓ પર ડાયરેક્ટ મેસેજ ચાલ્યો જાય ... માત્ર બે ત્રણ જણની પાસે
-- રાખવાનું છે બધાને આપવાનું નથી" — a meeting, an update, a gathering, sent
-- once and reaching every family, by two or three people only.
--
-- Only a superadmin sends; the samaj grants that role to its two or three.
-- Every family on the site (an account that is on and runs a profile) gets it
-- in the app as a notification, shown on home until read. Phones that allowed
-- notifications also get it as a phone alert (web push, free): this table
-- keeps each phone's push address, and the app server sends to them, since
-- the database cannot sign a push.
--
-- SMS and WhatsApp from the software cost money per message, which the trust
-- cannot pay, so neither is used.
-- ---------------------------------------------------------------------------

create table public.announcements (
  id         uuid primary key default gen_random_uuid(),
  body       text not null check (char_length(btrim(body)) between 1 and 1000),
  sent_by    uuid references public.accounts(id) on delete set null,
  sent_at    timestamptz not null default now(),
  recipients integer not null default 0,
  -- Phones the push services accepted it for; null until the app server reports.
  phones     integer
);

comment on table public.announcements is
  'Messages a superadmin sent to every family (20261212000300). Read and written only through functions.';

-- A phone that allowed notifications. The endpoint is the push service's
-- address for that phone; p256dh and auth encrypt what is sent to it.
create table public.push_subscriptions (
  endpoint   text primary key check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  account_id uuid not null references public.accounts(id) on delete cascade,
  p256dh     text not null check (char_length(p256dh) between 1 and 200),
  auth       text not null check (char_length(auth) between 1 and 100),
  created_at timestamptz not null default now()
);

create index push_subscriptions_account_idx on public.push_subscriptions (account_id);

-- No policies: both tables are reached only through the functions below.
alter table public.announcements enable row level security;
alter table public.push_subscriptions enable row level security;

-- ------------------------------------------------------------ audience ----
-- Every family on the site: an account that is on and runs a live profile.
-- A family switched off, the over-32s among them (20261212000100), is not.
create or replace function app.announcement_audience()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.id
    from public.accounts a
   where a.status = 'active'
     and exists (
       select 1
         from public.candidate_memberships m
         join public.candidates c on c.id = m.candidate_id
        where m.account_id = a.id and m.revoked_at is null and c.deleted_at is null)
$$;

create or replace function app.require_superadmin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.has_role('superadmin') then
    raise exception 'forbidden: only a superadmin can message every family' using errcode = '42501';
  end if;
end
$$;

-- ------------------------------------------------------- a phone joins ----
-- The phone's own account, not a family a superadmin is acting for. A phone
-- that signs in to another account moves to it.
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'unauthenticated: sign in first' using errcode = '42501';
  end if;

  insert into public.push_subscriptions (endpoint, account_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update
    set account_id = excluded.account_id, p256dh = excluded.p256dh, auth = excluded.auth;
end
$$;

-- ---------------------------------------------------------------- send ----
-- Writes the message to every family's notifications and hands back the
-- phones to alert. The app server sends the alerts, then reports with
-- admin_finish_announcement.
create or replace function public.admin_send_announcement(p_body text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_body  text := btrim(coalesce(p_body, ''));
  v_id    uuid;
  v_count integer;
begin
  perform app.require_superadmin();
  if char_length(v_body) not between 1 and 1000 then
    raise exception 'invalid: body' using errcode = '22023';
  end if;

  -- One at a time, so a second tap, or two superadmins at once, cannot send twice.
  lock table public.announcements in exclusive mode;
  if exists (select 1 from public.announcements a where a.sent_at > now() - interval '1 minute') then
    raise exception 'conflict: too_soon' using errcode = 'P0001';
  end if;

  insert into public.announcements (body, sent_by) values (v_body, auth.uid()) returning id into v_id;

  insert into public.notifications (account_id, kind, payload)
  select f, 'announcement', jsonb_build_object('announcement_id', v_id, 'message', v_body)
    from app.announcement_audience() f;
  get diagnostics v_count = row_count;

  update public.announcements set recipients = v_count where id = v_id;

  return jsonb_build_object(
    'id', v_id,
    'recipients', v_count,
    'subscriptions', coalesce((
      select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth))
        from public.push_subscriptions s
       where s.account_id in (select app.announcement_audience())), '[]'::jsonb));
end
$$;

-- How many phones took it, and the push addresses that are gone for good
-- (the family turned notifications off or cleared the browser).
create or replace function public.admin_finish_announcement(p_id uuid, p_phones integer, p_gone text[] default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform app.require_superadmin();
  update public.announcements set phones = greatest(coalesce(p_phones, 0), 0) where id = p_id;
  delete from public.push_subscriptions where endpoint = any(coalesce(p_gone, '{}'::text[]));
end
$$;

-- ------------------------------------------------------------ the page ----
-- How many families a message reaches, how many of them on a phone, and the
-- last ten messages with how many families have read each.
create or replace function public.admin_announcements()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform app.require_superadmin();

  return jsonb_build_object(
    'families', (select count(*) from app.announcement_audience()),
    'phones', (select count(distinct s.account_id) from public.push_subscriptions s
                where s.account_id in (select app.announcement_audience())),
    'sent', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', a.id, 'body', a.body, 'sent_at', a.sent_at,
               'recipients', a.recipients, 'phones', a.phones,
               'read', (select count(*) from public.notifications n
                         where n.kind = 'announcement' and n.read_at is not null
                           and n.payload ->> 'announcement_id' = a.id::text),
               'sent_by', coalesce(s.display_name, s.phone))
             order by a.sent_at desc)
        from (select * from public.announcements order by sent_at desc limit 10) a
        left join public.accounts s on s.id = a.sent_by), '[]'::jsonb));
end
$$;

revoke execute on function app.announcement_audience() from public, anon;
revoke execute on function app.require_superadmin() from public, anon;
revoke execute on function public.save_push_subscription(text, text, text) from public, anon;
revoke execute on function public.admin_send_announcement(text) from public, anon;
revoke execute on function public.admin_finish_announcement(uuid, integer, text[]) from public, anon;
revoke execute on function public.admin_announcements() from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated, service_role;
grant execute on function public.admin_send_announcement(text) to authenticated, service_role;
grant execute on function public.admin_finish_announcement(uuid, integer, text[]) to authenticated, service_role;
grant execute on function public.admin_announcements() to authenticated, service_role;
