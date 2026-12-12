-- ---------------------------------------------------------------------------
-- The boys and girls past 32 (20261212000100): admins see them with their
-- families' numbers, and one call switches those families off, except where
-- an account also runs a younger profile.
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
    json_build_object('sub', p_id::text, 'role', 'authenticated')::text, true);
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
  v_admin  uuid := '00000000-0000-4000-8000-000000000002';
  v_rajesh uuid := '00000000-0000-4000-8000-000000000010';
  v_aarav  uuid := '00000000-0000-4000-8000-000000000011';
  v_kavya  uuid := '00000000-0000-4000-8000-000000000012';
  v_riya   uuid := '00000000-0000-4000-8000-000000000013';
  v_nidhi  uuid := '00000000-0000-4000-8000-000000000014';
  v_today  date := (now() at time zone 'Asia/Kolkata')::date;
  c_aarav  uuid;
  c_kavya  uuid;
  c_nidhi  uuid;
  v_dobs   jsonb;
  v_row    record;
  v_result jsonb;
begin
  c_aarav := (select candidate_id from public.candidate_memberships where account_id = v_aarav and revoked_at is null);
  c_kavya := (select candidate_id from public.candidate_memberships where account_id = v_kavya and revoked_at is null);
  c_nidhi := (select candidate_id from public.candidate_memberships where account_id = v_nidhi and revoked_at is null);
  v_dobs := (select jsonb_object_agg(id, date_of_birth) from public.candidates where id in (c_aarav, c_kavya, c_nidhi));

  -- Kavya is past 32 and runs her own account alone. Aarav is past 32, but
  -- his father also runs younger profiles. Nidhi turns 32 today, which
  -- registration still allows.
  update public.candidates set date_of_birth = (v_today - interval '33 years')::date where id = c_kavya;
  update public.candidates set date_of_birth = (v_today - interval '32 years 1 day')::date where id = c_aarav;
  update public.candidates set date_of_birth = (v_today - interval '32 years')::date where id = c_nidhi;

  -- ------------------------------------------------------------ who asks --
  perform pg_temp.as_user(v_riya);
  perform pg_temp.ok(pg_temp.refused('select * from public.admin_over_age()') like 'forbidden%',
    'a family cannot read the list');
  perform pg_temp.ok(pg_temp.refused('select public.admin_switch_off_over_age()') like 'forbidden%',
    'nor switch anyone off');

  -- -------------------------------------------------------------- the list --
  perform pg_temp.as_user(v_admin);
  select * into v_row from public.admin_over_age() where candidate_id = c_kavya;
  perform pg_temp.ok(v_row.age = 33 and v_row.gender = 'female', 'Kavya is listed, a girl of 33');
  perform pg_temp.ok(v_row.switch_off and v_row.phones = array['9876500012'],
    'with her number, and she can be switched off');
  select * into v_row from public.admin_over_age() where candidate_id = c_aarav;
  perform pg_temp.ok(v_row.age = 32 and not v_row.switch_off,
    'Aarav is listed at 32, but left on, because his father also runs younger profiles');
  perform pg_temp.ok(v_row.phones @> array['9876543210', '9876500011'],
    'with both numbers that run him, his father''s and his own');
  perform pg_temp.ok(not exists (select 1 from public.admin_over_age() where candidate_id = c_nidhi),
    'Nidhi, 32 today, is not past 32');

  -- ------------------------------------------------------------ switch off --
  v_result := public.admin_switch_off_over_age();
  perform pg_temp.ok((v_result ->> 'profiles')::int = 1 and (v_result ->> 'accounts')::int = 1,
    'one profile and one account switched off: ' || v_result::text);
  perform pg_temp.ok((select status from public.accounts where id = v_kavya) = 'disabled',
    'Kavya is switched off');
  perform pg_temp.ok(not (select discoverable from public.candidates where id = c_kavya),
    'and has left Discover');
  perform pg_temp.ok((select banned_until from auth.users where id = v_kavya) is null,
    'she may still sign in to her own biodata');
  perform pg_temp.ok(exists (select 1 from public.account_activity
      where account_id = v_kavya and kind = 'account.status_changed' and detail ->> 'reason' like '%WhatsApp%'),
    'her timeline says why');
  perform pg_temp.ok((select status from public.accounts where id = v_rajesh) = 'active'
                 and (select status from public.accounts where id = v_aarav) = 'active'
                 and (select discoverable from public.candidates where id = c_aarav),
    'Aarav and his father are left on');
  perform pg_temp.ok(not exists (select 1 from public.admin_over_age() where candidate_id = c_kavya),
    'once off, Kavya leaves the list');
  perform pg_temp.ok((public.admin_switch_off_over_age() ->> 'accounts')::int = 0,
    'a second press switches nobody else off');

  -- ------------------------------------------------------------- put back --
  perform public.admin_set_account_status(v_kavya, 'active');
  update public.candidates c set date_of_birth = (v_dobs ->> c.id::text)::date where c.id in (c_aarav, c_kavya, c_nidhi);
  perform pg_temp.ok((select discoverable from public.candidates where id = c_kavya), 'Kavya is back');

  perform set_config('request.jwt.claims', null, false);
  raise notice 'over-age assertions passed';
end
$$;
