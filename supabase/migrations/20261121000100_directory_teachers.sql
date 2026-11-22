-- ---------------------------------------------------------------------------
-- Teachers join the samaj directory on home (2026-11-21).
--
-- A sixth group next to business people, doctors, lawyers, political and
-- government (20261103000100). Only the allowed list changes: the table's
-- check and the add function's own check. Reading and removing are untouched.
-- ---------------------------------------------------------------------------

alter table public.samaj_directory_entries
  drop constraint samaj_directory_entries_category_check;

alter table public.samaj_directory_entries
  add constraint samaj_directory_entries_category_check
  check (category in ('teachers', 'business', 'doctors', 'lawyers', 'political', 'government'));

create or replace function public.add_samaj_directory_entry(p_category text, p_name text, p_role text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me   uuid := app.acting_account_id();
  v_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_role text := regexp_replace(btrim(coalesce(p_role, '')), '\s+', ' ', 'g');
  v_id   uuid;
begin
  if not (app.has_member_access() or app.is_admin()) then
    raise exception 'forbidden: only approved families may add to the directory'
      using errcode = '42501';
  end if;

  if p_category is null
     or p_category not in ('teachers', 'business', 'doctors', 'lawyers', 'political', 'government') then
    raise exception 'invalid: category' using errcode = 'P0001';
  end if;
  if char_length(v_name) not between 2 and 80 then
    raise exception 'invalid: name' using errcode = 'P0001';
  end if;
  if char_length(v_role) not between 2 and 120 then
    raise exception 'invalid: role' using errcode = 'P0001';
  end if;

  if not app.is_admin()
     and (select count(*) from public.samaj_directory_entries where added_by = v_me) >= 50 then
    raise exception 'invalid: limit' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.samaj_directory_entries e
     where e.category = p_category
       and lower(btrim(e.name)) = lower(v_name)
       and lower(btrim(e.role)) = lower(v_role)
  ) then
    raise exception 'conflict: already listed' using errcode = '23505';
  end if;

  insert into public.samaj_directory_entries (category, name, role, added_by)
  values (p_category, v_name, v_role, v_me)
  returning id into v_id;

  return v_id;
end
$$;
