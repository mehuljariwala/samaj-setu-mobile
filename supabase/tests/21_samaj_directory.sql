-- ---------------------------------------------------------------------------
-- The samaj directory on home: approved families read and add, the family
-- that added an entry or an admin removes it, and nobody else gets in.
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
  v_new    uuid := '00000000-0000-4000-8000-000000002101';  -- signed up, nothing approved
  v_doc    uuid;
  v_other  uuid;
  i        integer;
begin
  insert into auth.users (id, phone, raw_user_meta_data)
  values (v_new, '919000002101', '{"display_name":"New family"}'::jsonb);

  -- ------------------------------------------------------------ who reads ---
  perform pg_temp.ok(not has_function_privilege('anon', 'public.samaj_directory()', 'execute'),
    'nobody signed out may read the directory');
  perform pg_temp.ok(pg_temp.refused(v_new, 'select * from public.samaj_directory()') = 'forbidden',
    'a family not yet approved may not read it');
  perform pg_temp.as_user(v_rajesh);
  perform pg_temp.ok((select count(*) from public.samaj_directory()) = 0, 'it starts empty');

  -- ------------------------------------------------------------- adding ---
  perform pg_temp.ok(pg_temp.refused(v_new,
      $q$select public.add_samaj_directory_entry('doctors', 'ડૉ. કોઈ', 'હૃદયરોગ નિષ્ણાત')$q$) = 'forbidden',
    'a family not yet approved may not add');

  perform pg_temp.as_user(v_rajesh);
  v_doc := public.add_samaj_directory_entry('doctors', '  ડૉ. રમેશ   ખત્રી ', ' બાળરોગ નિષ્ણાત, સુરત ');
  perform pg_temp.ok((select name = 'ડૉ. રમેશ ખત્રી' and role = 'બાળરોગ નિષ્ણાત, સુરત' and added_by = v_rajesh
                        from public.samaj_directory_entries where id = v_doc),
    'an approved family adds an entry, tidied of extra spaces, under its own account');
  perform pg_temp.ok(exists (select 1 from public.audit_events
                              where subject_table = 'samaj_directory_entries' and subject_id = v_doc
                                and action = 'insert' and actor_account_id = v_rajesh),
    'the addition is in the audit log under who added it');

  perform pg_temp.ok(pg_temp.refused(v_nidhi,
      $q$select public.add_samaj_directory_entry('doctors', 'ડૉ. રમેશ ખત્રી', 'બાળરોગ નિષ્ણાત, સુરત')$q$) = 'conflict',
    'the same person twice in one group is refused');
  perform pg_temp.ok(pg_temp.refused(v_rajesh,
      $q$select public.add_samaj_directory_entry('astrologers', 'કોઈ', 'કંઈક')$q$) = 'invalid',
    'only the six groups exist');
  perform pg_temp.ok(pg_temp.refused(v_rajesh,
      $q$select public.add_samaj_directory_entry('teachers', 'શ્રી કિરણ ખત્રી', 'ગણિત શિક્ષક, સુરત')$q$) is null,
    'teachers are a group (20261121000100)');
  perform pg_temp.ok(pg_temp.refused(v_rajesh,
      $q$select public.add_samaj_directory_entry('lawyers', ' ', 'વકીલ, હાઈકોર્ટ')$q$) = 'invalid',
    'a name is required');
  perform pg_temp.ok(pg_temp.refused(v_rajesh,
      $q$select public.add_samaj_directory_entry('lawyers', 'કોઈ વકીલ', '')$q$) = 'invalid',
    'a role is required');

  -- --------------------------------------------------------- what each sees ---
  perform pg_temp.as_user(v_rajesh);
  perform pg_temp.ok((select mine and removable from public.samaj_directory() where id = v_doc),
    'the family that added it sees it as its own and may remove it');
  perform pg_temp.as_user(v_nidhi);
  perform pg_temp.ok((select not mine and not removable from public.samaj_directory() where id = v_doc),
    'another family sees it but may not remove it');
  perform pg_temp.as_user(v_admin);
  perform pg_temp.ok((select not mine and removable from public.samaj_directory() where id = v_doc),
    'an admin may remove any entry');

  -- ------------------------------------------------------------ removing ---
  perform pg_temp.ok(pg_temp.refused(v_nidhi, format('select public.remove_samaj_directory_entry(%L)', v_doc)) = 'forbidden',
    'another family may not remove it');
  -- Two statements: within one, the planner may check the row before the call.
  perform pg_temp.ok(pg_temp.refused(v_rajesh, format('select public.remove_samaj_directory_entry(%L)', v_doc)) is null,
    'the family that added it may remove it');
  perform pg_temp.ok(not exists (select 1 from public.samaj_directory_entries where id = v_doc),
    'and it is gone');

  perform pg_temp.as_user(v_nidhi);
  v_other := public.add_samaj_directory_entry('government', 'શ્રી મહેશ ખત્રી', 'મામલતદાર કચેરી, સુરત');
  perform pg_temp.ok(pg_temp.refused(v_admin, format('select public.remove_samaj_directory_entry(%L)', v_other)) is null,
    'an admin may remove another family''s entry');
  perform pg_temp.ok(not exists (select 1 from public.samaj_directory_entries where id = v_other),
    'and it is gone');

  -- --------------------------------------------------------------- limit ---
  perform pg_temp.as_user(v_nidhi);
  for i in 1..50 loop
    perform public.add_samaj_directory_entry('business', 'વેપારી ' || i, 'દુકાન ' || i);
  end loop;
  perform pg_temp.ok(pg_temp.refused(v_nidhi,
      $q$select public.add_samaj_directory_entry('business', 'વેપારી 51', 'દુકાન 51')$q$) = 'invalid',
    'a family may keep at most 50 entries');

  delete from public.samaj_directory_entries;
  delete from auth.users where id = v_new;
  perform set_config('request.jwt.claims', null, false);
  raise notice 'samaj directory assertions passed';
end
$$;
