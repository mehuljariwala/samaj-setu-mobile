-- ---------------------------------------------------------------------------
-- The samaj's age limit for new registrations (20261206000100, 30 since 20261227000400): 18 up to and
-- including the 30th birthday, by India's date; an application from before
-- the rule can still be corrected as long as its birth date is not changed.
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
  v_meena  uuid := '00000000-0000-4000-8000-000000000015';
  v_today  date := (now() at time zone 'Asia/Kolkata')::date;
  v_oldest date := (v_today - interval '30 years')::date;
  v_start  jsonb;
  v_app    uuid;
  v_cand   uuid;
begin
  perform pg_temp.as_user(v_meena);

  perform pg_temp.ok(pg_temp.refused(format(
      $q$select public.start_registration('son', 'Ageout Onedaytoolate', %L, 'male')$q$, v_oldest - 1))
      = 'invalid: date_of_birth',
    'a boy one day past his 30th birthday cannot register');
  perform pg_temp.ok(pg_temp.refused(format(
      $q$select public.start_registration('daughter', 'Young Toosoon', %L, 'female')$q$, (v_today - interval '18 years')::date + 1))
      = 'invalid: date_of_birth',
    'a girl a day short of 18 cannot register');
  perform pg_temp.ok(pg_temp.refused(
      $q$select public.start_registration('son', 'Nobirth Date', null, 'male')$q$) = 'invalid: date_of_birth',
    'a birth date is needed');

  v_start := public.start_registration('son', 'Ageok Lastday', v_oldest, 'male');
  v_app := (v_start ->> 'application_id')::uuid;
  v_cand := (v_start ->> 'candidate_id')::uuid;
  perform pg_temp.ok(v_app is not null, 'on his 30th birthday itself he can still register');

  perform pg_temp.ok(pg_temp.refused(format(
      'select public.update_registration(%L, p_date_of_birth => %L)', v_app, v_oldest - 1)) = 'invalid: date_of_birth',
    'the draft cannot be moved to a birth date past 30');

  -- An application from before the rule, now past 30, is still open to correction.
  update public.candidates set date_of_birth = v_oldest - 400 where id = v_cand;
  perform pg_temp.ok(pg_temp.refused(format(
      'select public.update_registration(%L, p_city => %L, p_date_of_birth => %L)', v_app, 'Navsari', v_oldest - 400)) is null,
    'an older application can be corrected when its birth date stays the same');
  perform pg_temp.ok((select city = 'Navsari' from public.candidates where id = v_cand), 'and the correction is kept');

  delete from public.registration_applications where id = v_app;
  delete from public.candidate_memberships where candidate_id = v_cand;
  delete from public.candidates where id = v_cand;
  perform set_config('request.jwt.claims', null, false);
  raise notice 'join age limit assertions passed';
end
$$;
