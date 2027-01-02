-- ---------------------------------------------------------------------------
-- The age gap (20270102000200): a boy of 30 or more and a girl more than 3
-- years younger are not shown to each other; an interest from before stays.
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

-- A null id is a visitor who is not signed in.
create or replace function pg_temp.as_user(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    case when p_id is null then json_build_object('role', 'anon')::text
         else json_build_object('sub', p_id::text, 'role', 'authenticated')::text end, true);
end
$$;

-- Reports whether a statement was refused, and with which kind of error.
create or replace function pg_temp.refused(p_user uuid, p_sql text)
returns text
language plpgsql
as $$
begin
  perform pg_temp.as_user(p_user);
  execute p_sql;
  return null;
exception
  when others then
    return split_part(sqlerrm, ':', 1);
end
$$;

do $$
declare
  v_aarav uuid := '00000000-0000-4000-8000-000000000011';
  v_kavya uuid := '00000000-0000-4000-8000-000000000012';
  v_meena uuid := '00000000-0000-4000-8000-000000000015';  -- runs Dhara's profile
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  c_aarav uuid; c_kavya uuid; c_dhara uuid;
  v_dobs  jsonb;
  v_id    uuid;
begin
  c_aarav := (select candidate_id from public.candidate_memberships where account_id = v_aarav and revoked_at is null);
  c_kavya := (select candidate_id from public.candidate_memberships where account_id = v_kavya and revoked_at is null);
  c_dhara := (select id from public.candidates where full_name = 'ધારા જોષી' and discoverable);
  select jsonb_object_agg(id, date_of_birth) into v_dobs from public.candidates where id in (c_aarav, c_kavya, c_dhara);
  delete from public.interests where c_aarav in (from_candidate_id, to_candidate_id);

  -- The samaj's own example: he is 30; 28 shows, 25 does not, 35 does.
  update public.candidates set date_of_birth = (v_today - interval '30 years')::date where id = c_aarav;
  update public.candidates set date_of_birth = (v_today - interval '28 years')::date where id = c_kavya;
  update public.candidates set date_of_birth = (v_today - interval '25 years')::date where id = c_dhara;
  perform pg_temp.as_user(v_aarav);
  perform pg_temp.ok(app.eligibility(c_aarav, c_kavya) = 'eligible' and exists (select 1 from public.discover(c_aarav, p_limit => 50) where id = c_kavya),
    'at 30 he sees a girl of 28');
  perform pg_temp.ok(not exists (select 1 from public.discover(c_aarav, p_limit => 50) where id = c_dhara), 'not one of 25');
  perform pg_temp.ok((select p ->> 'verdict' = 'excluded_age_gap' and p #>> '{explanation,en}' like '%3 years%' and not p ? 'full_name'
                        from public.get_candidate_profile(c_aarav, c_dhara) p), 'nor opens her profile, and is told why');
  perform pg_temp.ok(pg_temp.refused(v_aarav, format('select public.send_interest(%L, %L)', c_aarav, c_dhara)) = 'ineligible',
    'nor writes to her');
  perform pg_temp.as_user(v_meena);
  perform pg_temp.ok(not exists (select 1 from public.discover(c_dhara, p_limit => 50) where id = c_aarav), 'and she does not see him');
  update public.candidates set date_of_birth = (v_today - interval '35 years')::date where id = c_kavya;
  perform pg_temp.ok(app.eligibility(c_aarav, c_kavya) = 'eligible', 'at 30 he sees a girl of 35');

  -- The edge, in the whole years a profile shows.
  update public.candidates set date_of_birth = (v_today - interval '28 years' + interval '1 day')::date where id = c_dhara;
  perform pg_temp.ok(app.eligibility(c_aarav, c_dhara) = 'eligible', 'a girl of 27, one day short of 28, is within 3 years');
  update public.candidates set date_of_birth = (v_today - interval '27 years' + interval '1 day')::date where id = c_dhara;
  perform pg_temp.ok(app.eligibility(c_aarav, c_dhara) = 'excluded_age_gap', 'a girl of 26 is not');
  update public.candidates set date_of_birth = (v_today - interval '30 years' + interval '1 day')::date where id = c_aarav;
  update public.candidates set date_of_birth = (v_today - interval '20 years')::date where id = c_dhara;
  perform pg_temp.ok(app.eligibility(c_aarav, c_dhara) = 'eligible', 'under 30 he sees everyone, as before');

  -- An interest sent before he turned 30.
  perform pg_temp.as_user(v_aarav);
  v_id := public.send_interest(c_aarav, c_dhara);
  update public.candidates set date_of_birth = (v_today - interval '31 years')::date where id = c_aarav;
  perform pg_temp.ok(app.eligibility(c_dhara, c_aarav) = 'eligible', 'she can still open the profile of a boy who wrote before');
  perform pg_temp.ok(not exists (select 1 from public.discover(c_aarav, p_limit => 50) where id = c_dhara), 'though Discover no longer lists her');
  perform pg_temp.as_user(v_meena);
  perform public.respond_interest(v_id, false);
  perform pg_temp.ok(app.eligibility(c_aarav, c_dhara) = 'excluded_age_gap', 'once she declines, the rule applies');

  delete from public.interests where id = v_id;
  update public.candidates c set date_of_birth = (v_dobs ->> c.id::text)::date where c.id in (c_aarav, c_kavya, c_dhara);
  perform set_config('request.jwt.claims', null, false);
  raise notice 'age gap assertions passed';
end
$$;
