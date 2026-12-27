-- ---------------------------------------------------------------------------
-- નોકરી: jobs offered to the samaj, a third choice on the opening screen
-- (2026-12-27).
--
-- Works like the samaj directory (20261206000200):
--
--   who may read     anyone, signed in or not; approved jobs only
--   who may post     anyone, signed in or not
--   who approves     an admin; until then only admins see the job, so nobody
--                    can put a stranger's number or a false offer on the page
--   who may remove   an admin, or the approved family that posted it
--
-- An admin's own post shows at once. A job shows for 30 days from its
-- approval and is then deleted the next time someone posts, so filled jobs do
-- not pile up and nobody has to come back to take one down.
--
-- No policies: the table is read and written only by the functions below.
-- ---------------------------------------------------------------------------

create table public.job_posts (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(title) between 2 and 80),
  company     text not null check (char_length(company) between 2 and 80),
  place       text not null check (char_length(place) between 2 and 80),
  -- lib/jobs.ts lists the same kinds with their labels.
  kind        text not null check (kind in ('full_time', 'part_time', 'from_home')),
  pay         text check (char_length(pay) between 2 and 60),
  details     text check (char_length(details) between 2 and 600),
  phone       text not null check (phone ~ '^[6-9][0-9]{9}$'),
  added_by    uuid references public.accounts (id) on delete set null,
  approved_at timestamptz,
  approved_by uuid references public.accounts (id) on delete set null,
  created_at  timestamptz not null default now()
);

comment on table public.job_posts is
  'Jobs offered to the samaj (/naukri). Posted by anyone, shown for 30 days once an admin approves; see 20261227000100.';

alter table public.job_posts enable row level security;

create trigger job_posts_audit
  after insert or update or delete on public.job_posts
  for each row execute function app.audit_change();

-- ------------------------------------------------------------------ read ---
-- Approved jobs, newest first. An admin also gets the ones waiting, on top.
create or replace function public.job_posts()
returns table (
  id        uuid,
  title     text,
  company   text,
  place     text,
  kind      text,
  pay       text,
  details   text,
  phone     text,
  posted_at timestamptz,
  waiting   boolean,
  removable boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me    uuid := app.acting_account_id();
  v_admin boolean := app.is_admin();
  v_owner boolean := v_me is not null and app.has_member_access();
begin
  return query
    select j.id, j.title, j.company, j.place, j.kind, j.pay, j.details, j.phone,
           coalesce(j.approved_at, j.created_at), j.approved_at is null,
           v_admin or (v_owner and j.added_by is not distinct from v_me)
      from public.job_posts j
     where j.approved_at > now() - interval '30 days'
        or (v_admin and j.approved_at is null)
     order by j.approved_at is null desc, coalesce(j.approved_at, j.created_at) desc
     limit 300;
end
$$;

revoke execute on function public.job_posts() from public;
grant execute on function public.job_posts() to anon, authenticated, service_role;

-- ------------------------------------------------------------------ post ---
-- True when the job shows at once (an admin posted it); false when it waits.
create or replace function public.add_job_post(
  p_title   text,
  p_company text,
  p_place   text,
  p_kind    text,
  p_phone   text,
  p_pay     text default null,
  p_details text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin   boolean := app.is_admin();
  v_title   text := regexp_replace(btrim(coalesce(p_title, '')), '\s+', ' ', 'g');
  v_company text := regexp_replace(btrim(coalesce(p_company, '')), '\s+', ' ', 'g');
  v_place   text := regexp_replace(btrim(coalesce(p_place, '')), '\s+', ' ', 'g');
  v_pay     text := nullif(regexp_replace(btrim(coalesce(p_pay, '')), '\s+', ' ', 'g'), '');
  -- Keeps its line breaks: people write a job's details as a list.
  v_details text := nullif(btrim(coalesce(p_details, ''), E' \t\r\n'), '');
  v_phone   text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
begin
  if char_length(v_title) not between 2 and 80 then
    raise exception 'invalid: title' using errcode = 'P0001';
  end if;
  if char_length(v_company) not between 2 and 80 then
    raise exception 'invalid: company' using errcode = 'P0001';
  end if;
  if char_length(v_place) not between 2 and 80 then
    raise exception 'invalid: place' using errcode = 'P0001';
  end if;
  if p_kind is null or p_kind not in ('full_time', 'part_time', 'from_home') then
    raise exception 'invalid: kind' using errcode = 'P0001';
  end if;
  if char_length(v_pay) not between 2 and 60 then
    raise exception 'invalid: pay' using errcode = 'P0001';
  end if;
  if char_length(v_details) not between 2 and 600 then
    raise exception 'invalid: details' using errcode = 'P0001';
  end if;
  -- Written as +91 98250 35380 or 098250 35380, it is the same mobile.
  if v_phone ~ '^(91|0)[6-9][0-9]{9}$' then
    v_phone := right(v_phone, 10);
  end if;
  if v_phone !~ '^[6-9][0-9]{9}$' then
    raise exception 'invalid: phone' using errcode = 'P0001';
  end if;

  delete from public.job_posts where approved_at <= now() - interval '30 days';

  -- shortcut: one cap for everyone waiting, as in the directory; per-visitor
  -- limits if it fills up.
  if not v_admin and (select count(*) from public.job_posts where approved_at is null) >= 100 then
    raise exception 'invalid: busy' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.job_posts j
     where j.phone = v_phone and lower(j.title) = lower(v_title) and lower(j.place) = lower(v_place)
  ) then
    raise exception 'conflict: already posted' using errcode = '23505';
  end if;

  insert into public.job_posts
    (title, company, place, kind, pay, details, phone, added_by, approved_at, approved_by)
  values (
    v_title, v_company, v_place, p_kind, v_pay, v_details, v_phone, app.acting_account_id(),
    case when v_admin then now() end,
    case when v_admin then app.current_account_id() end
  );

  return v_admin;
end
$$;

revoke execute on function public.add_job_post(text, text, text, text, text, text, text) from public;
grant execute on function public.add_job_post(text, text, text, text, text, text, text)
  to anon, authenticated, service_role;

-- --------------------------------------------------------------- approve ---
create or replace function public.admin_approve_job_post(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not app.is_admin() then
    raise exception 'forbidden: admins only' using errcode = '42501';
  end if;

  update public.job_posts
     set approved_at = now(), approved_by = app.current_account_id()
   where id = p_id and approved_at is null;
  if not found then
    raise exception 'not_found: no such waiting job' using errcode = 'P0002';
  end if;
end
$$;

revoke execute on function public.admin_approve_job_post(uuid) from public, anon;
grant execute on function public.admin_approve_job_post(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------- remove ---
-- Also how an admin turns a waiting job down.
create or replace function public.remove_job_post(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job public.job_posts;
begin
  select * into v_job from public.job_posts where id = p_id for update;
  if v_job.id is null then
    raise exception 'not_found: no such job' using errcode = 'P0002';
  end if;

  if not (app.is_admin()
          or (app.has_member_access()
              and v_job.added_by is not null
              and v_job.added_by = app.acting_account_id())) then
    raise exception 'forbidden: only the family that posted it, or an admin, may remove it'
      using errcode = '42501';
  end if;

  delete from public.job_posts where id = p_id;
end
$$;

revoke execute on function public.remove_job_post(uuid) from public, anon;
grant execute on function public.remove_job_post(uuid) to authenticated, service_role;
