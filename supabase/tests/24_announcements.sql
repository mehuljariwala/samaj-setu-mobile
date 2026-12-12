-- ---------------------------------------------------------------------------
-- One message from a superadmin to every family (20261212000300): who may
-- send, who gets it, the phones handed back for alerts, and what the page
-- reads.
--
-- Same conventions as 01_assertions.sql: raise on failure, silent on success.
-- ---------------------------------------------------------------------------

\set ON_ERROR_STOP on

create or replace function pg_temp.ok(p_condition boolean, p_what text)
returns void
language plpgsql
as $$
begin
  if p_condition is not true then
    raise exception 'ASSERTION FAILED: %', p_what;
  end if;
end
$$;

create or replace function pg_temp.as_user(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    case when p_id is null then json_build_object('role', 'anon')::text
         else json_build_object('sub', p_id::text, 'role', 'authenticated')::text end, true);
end
$$;

create or replace function pg_temp.refused(p_sql text)
returns text
language plpgsql
as $$
begin
  execute p_sql;
  return null;
exception
  when others then
    return sqlerrm;
end
$$;

do $$
declare
  v_super uuid := '00000000-0000-4000-8000-000000000001';
  v_admin uuid := '00000000-0000-4000-8000-000000000002';
  v_kavya uuid := '00000000-0000-4000-8000-000000000012';
  v_riya  uuid := '00000000-0000-4000-8000-000000000013';
  v_phone text := 'https://fcm.googleapis.com/fcm/send/riya-phone';
  v_sent  jsonb;
  v_page  jsonb;
  v_note  uuid;
begin
  -- ------------------------------------------------------- a phone joins --
  perform pg_temp.as_user(null);
  perform pg_temp.ok(pg_temp.refused(format('select public.save_push_subscription(%L, %L, %L)', v_phone, 'k', 'a'))
    like 'unauthenticated%', 'a phone must be signed in to join');
  perform pg_temp.as_user(v_riya);
  perform public.save_push_subscription(v_phone, 'key', 'secret');
  perform public.save_push_subscription(v_phone, 'key2', 'secret2');
  perform pg_temp.ok((select count(*) from public.push_subscriptions where endpoint = v_phone and p256dh = 'key2') = 1,
    'saving the same phone again updates it');
  perform pg_temp.ok((select relrowsecurity from pg_class where oid = 'public.push_subscriptions'::regclass)
                 and not exists (select 1 from pg_policies where tablename in ('push_subscriptions', 'announcements')),
    'nobody reads push addresses or messages except through the functions');

  -- ------------------------------------------------------------ who sends --
  perform pg_temp.ok(pg_temp.refused('select public.admin_send_announcement(''hello'')') like 'forbidden%',
    'a family cannot send');
  perform pg_temp.as_user(v_admin);
  perform pg_temp.ok(pg_temp.refused('select public.admin_send_announcement(''hello'')') like 'forbidden%',
    'nor an admin: only a superadmin');
  perform pg_temp.ok(pg_temp.refused('select public.admin_announcements()') like 'forbidden%',
    'and only a superadmin sees the page');

  -- ------------------------------------------------------------------ send --
  perform pg_temp.as_user(v_super);
  perform public.admin_set_account_status(v_kavya, 'disabled');
  perform pg_temp.ok(pg_temp.refused('select public.admin_send_announcement(''   '')') like 'invalid%',
    'an empty message is refused');

  v_sent := public.admin_send_announcement('  રવિવારે સાંજે ૫ વાગે સમાજની મીટિંગ છે.  ');
  perform pg_temp.ok((v_sent ->> 'recipients')::int = (select count(*) from app.announcement_audience()),
    'every family on the site gets it');
  perform pg_temp.ok(exists (select 1 from public.notifications
      where account_id = v_riya and kind = 'announcement'
        and payload ->> 'message' = 'રવિવારે સાંજે ૫ વાગે સમાજની મીટિંગ છે.'
        and payload ->> 'announcement_id' = v_sent ->> 'id'),
    'Riya has it in her notifications, trimmed');
  perform pg_temp.ok(not exists (select 1 from public.notifications where account_id = v_kavya and kind = 'announcement'),
    'a family switched off does not');
  perform pg_temp.ok(not exists (select 1 from public.notifications where account_id = v_admin and kind = 'announcement'),
    'nor staff, who run no profile');
  perform pg_temp.ok(v_sent -> 'subscriptions' @> jsonb_build_array(jsonb_build_object(
      'endpoint', v_phone, 'p256dh', 'key2', 'auth', 'secret2')),
    'her phone is handed back to be alerted');
  perform pg_temp.ok(pg_temp.refused('select public.admin_send_announcement(''again'')') like 'conflict%',
    'a second message within a minute is refused, so a double tap sends once');

  -- ---------------------------------------------------------------- report --
  perform public.admin_finish_announcement((v_sent ->> 'id')::uuid, 1, array[v_phone]);
  perform pg_temp.ok((select phones from public.announcements where id = (v_sent ->> 'id')::uuid) = 1,
    'the phones that took it are recorded');
  perform pg_temp.ok(not exists (select 1 from public.push_subscriptions where endpoint = v_phone),
    'a phone gone for good is forgotten');

  -- ------------------------------------------------------------------ page --
  perform pg_temp.as_user(v_riya);
  v_note := (select id from public.notifications where account_id = v_riya and kind = 'announcement');
  update public.notifications set read_at = now() where id = v_note;
  perform pg_temp.as_user(v_super);
  v_page := public.admin_announcements();
  perform pg_temp.ok((v_page ->> 'families')::int = (v_sent ->> 'recipients')::int, 'the page says how many families');
  perform pg_temp.ok((v_page -> 'sent' -> 0 ->> 'read')::int = 1, 'and that one has read it');

  perform public.admin_set_account_status(v_kavya, 'active');
  perform set_config('request.jwt.claims', null, false);
  raise notice 'announcement assertions passed';
end
$$;
