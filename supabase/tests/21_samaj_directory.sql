-- ---------------------------------------------------------------------------
-- The samaj directory (20261103000100, opened up in 20261206000200): anyone
-- reads approved entries and adds new ones, an admin approves them first, and
-- the family that added an entry or an admin removes it.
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
  v_doc    uuid;
  v_live   boolean;
  i        integer;
begin
  -- ------------------------------------------------------------ who reads ---
  perform pg_temp.ok(has_function_privilege('anon', 'public.samaj_directory(text)', 'execute')
                     and has_function_privilege('anon', 'public.samaj_directory_counts()', 'execute'),
    'a visitor who is not signed in may read the directory');
  perform pg_temp.ok(not has_function_privilege('anon', 'public.admin_samaj_directory_waiting()', 'execute'),
    'but not what is waiting for an admin');
  perform pg_temp.as_user(null);
  perform pg_temp.ok((select count(*) from public.samaj_directory_counts()) = 0, 'it starts empty');

  -- --------------------------------------------- a visitor adds, admin approves ---
  perform pg_temp.as_user(null);
  v_live := public.add_samaj_directory_entry('doctors', '  ડૉ. રમેશ   ખત્રી ', ' બાળરોગ નિષ્ણાત, સુરત ', '+91 98250 35380', ' અડાજણ,  સુરત ');
  perform pg_temp.ok(v_live = false, 'a visitor''s entry waits for an admin');
  select id into v_doc from public.samaj_directory_entries where phone = '9825035380';
  perform pg_temp.ok((select name = 'ડૉ. રમેશ ખત્રી' and role = 'બાળરોગ નિષ્ણાત, સુરત' and address = 'અડાજણ, સુરત'
                             and added_by is null and approved_at is null
                        from public.samaj_directory_entries where id = v_doc),
    'it is stored tidied of extra spaces, with the number as ten digits and nobody as its family');
  perform pg_temp.ok(not exists (select 1 from public.samaj_directory('doctors')), 'nobody sees it yet');
  perform pg_temp.ok(not exists (select 1 from public.samaj_directory_counts()), 'nor counts it');
  perform pg_temp.ok(pg_temp.refused(v_rajesh, 'select * from public.admin_samaj_directory_waiting()') = 'forbidden',
    'a family may not see what is waiting');
  perform pg_temp.ok(pg_temp.refused(v_rajesh, format('select public.admin_approve_samaj_directory_entry(%L)', v_doc)) = 'forbidden',
    'nor approve it');

  perform pg_temp.as_user(v_admin);
  perform pg_temp.ok((select from_family = false from public.admin_samaj_directory_waiting() where id = v_doc),
    'an admin sees it waiting, marked as not from a family');
  perform public.admin_approve_samaj_directory_entry(v_doc);
  perform pg_temp.ok(pg_temp.refused(v_admin, format('select public.admin_approve_samaj_directory_entry(%L)', v_doc)) = 'not_found',
    'it cannot be approved twice');

  perform pg_temp.as_user(null);
  perform pg_temp.ok((select phone = '9825035380' and address = 'અડાજણ, સુરત' and not removable
                        from public.samaj_directory('doctors') where id = v_doc),
    'once approved, a visitor sees it with its number and may not remove it');
  perform pg_temp.ok((select people = 1 from public.samaj_directory_counts() where category = 'doctors'),
    'and it is counted');
  perform pg_temp.ok(exists (select 1 from public.audit_events
                              where subject_table = 'samaj_directory_entries' and subject_id = v_doc
                                and action = 'insert' and actor_account_id is null),
    'the addition is in the audit log, with no one signed in');

  -- ----------------------------------------------------------- checks ---
  perform pg_temp.ok(pg_temp.refused(null,
      $q$select public.add_samaj_directory_entry('doctors', 'ડૉ. બીજા', 'હૃદયરોગ', '09825035380')$q$) = 'conflict',
    'the same number twice in one group is refused');
  perform pg_temp.ok(pg_temp.refused(null,
      $q$select public.add_samaj_directory_entry('doctors', 'ડૉ. રમેશ ખત્રી', 'બાળરોગ નિષ્ણાત, સુરત', '9876543210')$q$) = 'conflict',
    'the same person twice in one group is refused');
  perform pg_temp.ok(pg_temp.refused(null,
      $q$select public.add_samaj_directory_entry('astrologers', 'કોઈ', 'કંઈક', '9876543210')$q$) = 'invalid',
    'only the listed groups exist');
  perform pg_temp.ok(pg_temp.refused(null,
      $q$select public.add_samaj_directory_entry('lawyers', ' ', 'વકીલ, હાઈકોર્ટ', '9876543210')$q$) = 'invalid',
    'a name is required');
  perform pg_temp.ok(pg_temp.refused(null,
      $q$select public.add_samaj_directory_entry('lawyers', 'કોઈ વકીલ', '', '9876543210')$q$) = 'invalid',
    'a role is required');
  perform pg_temp.ok(pg_temp.refused(null,
      $q$select public.add_samaj_directory_entry('lawyers', 'કોઈ વકીલ', 'હાઈકોર્ટ', '12345')$q$) = 'invalid',
    'a ten-digit mobile number is required');
  perform pg_temp.ok(pg_temp.refused(null,
      $q$select public.add_samaj_directory_entry('home_business', 'કોઈ બહેન', 'ટિફિન', '9876543210', null)$q$) is null,
    'the address may be left out, and home businesses are a group');
  perform pg_temp.ok((select bool_and(app.is_directory_category(g))
                        from unnest(array['finance', 'electrical', 'media', 'travel', 'vehicles', 'other']) g),
    'the groups taken out of other services exist (20261227000200), and other services stays');

  -- ------------------------------------------------- an admin adds at once ---
  perform pg_temp.as_user(v_admin);
  perform pg_temp.ok(public.add_samaj_directory_entry('teachers', 'શ્રી કિરણ ખત્રી', 'ગણિત, સુરત', '9712345678'),
    'an admin''s own entry shows at once');
  perform pg_temp.ok(exists (select 1 from public.samaj_directory('teachers') where name = 'શ્રી કિરણ ખત્રી'),
    'and is listed');

  -- ------------------------------------------------------------ removing ---
  perform pg_temp.as_user(v_nidhi);
  perform public.add_samaj_directory_entry('government', 'શ્રી મહેશ ખત્રી', 'મામલતદાર કચેરી, સુરત', '9898989898');
  select id into v_doc from public.samaj_directory_entries where phone = '9898989898';
  perform pg_temp.ok((select added_by = v_nidhi from public.samaj_directory_entries where id = v_doc),
    'a family''s entry is kept under its account');
  perform pg_temp.as_user(v_admin);
  perform public.admin_approve_samaj_directory_entry(v_doc);
  perform pg_temp.as_user(v_nidhi);
  perform pg_temp.ok((select removable from public.samaj_directory('government') where id = v_doc),
    'the family that added it may remove it');
  perform pg_temp.as_user(v_rajesh);
  perform pg_temp.ok((select not removable from public.samaj_directory('government') where id = v_doc),
    'another family may not');
  perform pg_temp.ok(pg_temp.refused(v_rajesh, format('select public.remove_samaj_directory_entry(%L)', v_doc)) = 'forbidden',
    'and is refused if it tries');
  perform pg_temp.ok(pg_temp.refused(v_nidhi, format('select public.remove_samaj_directory_entry(%L)', v_doc)) is null,
    'the family removes it');
  perform pg_temp.ok(not exists (select 1 from public.samaj_directory_entries where id = v_doc), 'and it is gone');

  -- --------------------------------------------------------------- limits ---
  perform pg_temp.as_user(v_nidhi);
  for i in 1..50 loop
    perform public.add_samaj_directory_entry('business', 'વેપારી ' || i, 'દુકાન ' || i, (9000000000 + i)::text);
  end loop;
  perform pg_temp.ok(pg_temp.refused(v_nidhi,
      $q$select public.add_samaj_directory_entry('business', 'વેપારી 51', 'દુકાન 51', '9000000051')$q$) = 'invalid',
    'a family may keep at most 50 entries');

  perform pg_temp.as_user(null);
  for i in 1..200 - (select count(*) from public.samaj_directory_entries where approved_at is null) loop
    perform public.add_samaj_directory_entry('other', 'સેવા ' || i, 'કામ ' || i, (8000000000 + i)::text);
  end loop;
  perform pg_temp.ok(pg_temp.refused(null,
      $q$select public.add_samaj_directory_entry('other', 'સેવા વધુ', 'કામ વધુ', '8100000000')$q$) = 'invalid',
    'once 200 entries are waiting, more wait until an admin catches up');
  perform pg_temp.as_user(v_admin);
  perform pg_temp.ok(public.add_samaj_directory_entry('other', 'એડમિનની સેવા', 'કામ', '8100000001'),
    'an admin can still add');

  delete from public.samaj_directory_entries;
  perform set_config('request.jwt.claims', null, false);
  raise notice 'samaj directory assertions passed';
end
$$;
