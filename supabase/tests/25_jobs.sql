-- ---------------------------------------------------------------------------
-- Jobs (20261227000100): anyone posts and reads, an admin approves first, a
-- job shows for 30 days, and the family that posted it or an admin removes it.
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
  v_admin  uuid := '00000000-0000-4000-8000-000000000002';
  v_rajesh uuid := '00000000-0000-4000-8000-000000000010';
  v_nidhi  uuid := '00000000-0000-4000-8000-000000000014';
  v_job    uuid;
  i        integer;
begin
  -- --------------------------------------------- a visitor posts, admin approves ---
  perform pg_temp.ok(has_function_privilege('anon', 'public.job_posts()', 'execute')
                     and not has_function_privilege('anon', 'public.admin_approve_job_post(uuid)', 'execute')
                     and not has_function_privilege('anon', 'public.remove_job_post(uuid)', 'execute'),
    'a visitor may read jobs, not approve or remove them');
  perform pg_temp.as_user(null);
  perform pg_temp.ok(public.add_job_post('  એકાઉન્ટન્ટ ', 'ખત્રી  ટેક્સટાઇલ', ' સુરત ', 'full_time', '+91 98250 35380',
      '₹15,000 – 20,000', E' Tally આવડવું જોઈએ\nસમય 10 થી 7 \n') = false, 'a visitor''s job waits for an admin');
  select id into v_job from public.job_posts where phone = '9825035380';
  perform pg_temp.ok((select title = 'એકાઉન્ટન્ટ' and company = 'ખત્રી ટેક્સટાઇલ' and place = 'સુરત'
                             and details = E'Tally આવડવું જોઈએ\nસમય 10 થી 7' and added_by is null
                        from public.job_posts where id = v_job),
    'it is stored tidied, with the line breaks of its details kept');
  perform pg_temp.ok(not exists (select 1 from public.job_posts()), 'a visitor does not see it yet');
  perform pg_temp.as_user(v_rajesh);
  perform pg_temp.ok(not exists (select 1 from public.job_posts()), 'nor does a family');
  perform pg_temp.ok(pg_temp.refused(v_rajesh, format('select public.admin_approve_job_post(%L)', v_job)) = 'forbidden',
    'nor may it approve it');

  perform pg_temp.as_user(v_admin);
  perform pg_temp.ok((select waiting and removable from public.job_posts() where id = v_job), 'an admin sees it waiting');
  perform public.admin_approve_job_post(v_job);
  perform pg_temp.ok(pg_temp.refused(v_admin, format('select public.admin_approve_job_post(%L)', v_job)) = 'not_found',
    'it cannot be approved twice');
  perform pg_temp.as_user(null);
  perform pg_temp.ok((select phone = '9825035380' and not waiting and not removable from public.job_posts() where id = v_job),
    'once approved, a visitor sees it with its number and may not remove it');

  -- ----------------------------------------------------------- checks ---
  perform pg_temp.ok(pg_temp.refused(null,
      $q$select public.add_job_post('એકાઉન્ટન્ટ', 'બીજી ફર્મ', 'સુરત', 'part_time', '09825035380')$q$) = 'conflict',
    'the same job from the same number twice is refused');
  perform pg_temp.ok(pg_temp.refused(null,
      $q$select public.add_job_post('', 'ફર્મ', 'સુરત', 'full_time', '9876543210')$q$) = 'invalid', 'a title is required');
  perform pg_temp.ok(pg_temp.refused(null,
      $q$select public.add_job_post('સેલ્સમેન', 'ફર્મ', 'સુરત', 'pyramid', '9876543210')$q$) = 'invalid', 'only the listed kinds exist');
  perform pg_temp.ok(pg_temp.refused(null,
      $q$select public.add_job_post('સેલ્સમેન', 'ફર્મ', 'સુરત', null, '9876543210')$q$) = 'invalid', 'a kind is required');
  perform pg_temp.ok(pg_temp.refused(null,
      $q$select public.add_job_post('સેલ્સમેન', 'ફર્મ', 'સુરત', 'full_time', '12345')$q$) = 'invalid', 'a mobile number is required');
  perform pg_temp.ok(pg_temp.refused(null, format(
      'select public.add_job_post(%L, %L, %L, %L, %L, null, %L)', 'સેલ્સમેન', 'ફર્મ', 'સુરત', 'full_time', '9876543210', repeat('x', 601))) = 'invalid',
    'the details have a limit');

  -- ------------------------------------------------------------ removing ---
  perform pg_temp.as_user(v_admin);
  perform pg_temp.ok(public.add_job_post('શિક્ષિકા', 'સ્કૂલ', 'સુરત', 'part_time', '9712345678'), 'an admin''s own job shows at once');
  perform pg_temp.as_user(v_nidhi);
  perform public.add_job_post('પેકિંગ', 'ઘર ઉદ્યોગ', 'સુરત', 'from_home', '9898989898');
  select id into v_job from public.job_posts where phone = '9898989898';
  perform pg_temp.as_user(v_admin);
  perform public.admin_approve_job_post(v_job);
  perform pg_temp.ok(pg_temp.refused(v_rajesh, format('select public.remove_job_post(%L)', v_job)) = 'forbidden',
    'another family may not remove a family''s job');
  perform pg_temp.as_user(v_nidhi);
  perform pg_temp.ok((select removable from public.job_posts() where id = v_job), 'the family that posted it may');
  perform public.remove_job_post(v_job);
  perform pg_temp.ok(not exists (select 1 from public.job_posts where id = v_job), 'and it is gone');

  -- --------------------------------------------------------- 30 days ---
  update public.job_posts set approved_at = now() - interval '30 days' where phone = '9825035380';
  perform pg_temp.as_user(null);
  perform pg_temp.ok(not exists (select 1 from public.job_posts() where phone = '9825035380'), 'after 30 days a job stops showing');
  perform public.add_job_post('એકાઉન્ટન્ટ', 'ખત્રી ટેક્સટાઇલ', 'સુરત', 'full_time', '9825035380');
  perform pg_temp.ok((select count(*) from public.job_posts where phone = '9825035380') = 1,
    'and may be posted again, which deletes the old one');

  -- --------------------------------------------------------------- limit ---
  for i in 1..100 - (select count(*) from public.job_posts where approved_at is null) loop
    perform public.add_job_post('કામ ' || i, 'ફર્મ', 'સુરત', 'full_time', (8000000000 + i)::text);
  end loop;
  perform pg_temp.ok(pg_temp.refused(null,
      $q$select public.add_job_post('વધુ કામ', 'ફર્મ', 'સુરત', 'full_time', '8100000000')$q$) = 'invalid',
    'once 100 jobs are waiting, more wait until an admin catches up');
  perform pg_temp.as_user(v_admin);
  perform pg_temp.ok(public.add_job_post('એડમિનનું કામ', 'ફર્મ', 'સુરત', 'full_time', '8100000001'), 'an admin can still post');

  delete from public.job_posts;
  perform set_config('request.jwt.claims', null, false);
  raise notice 'jobs assertions passed';
end
$$;
