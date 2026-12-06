-- ---------------------------------------------------------------------------
-- The samaj directory opens to everyone, with phone numbers (2026-12-06).
--
-- The samaj asked for the directory (20261103000100) to be on the opening
-- screen, readable without logging in, so that anyone can find a doctor,
-- lawyer or teacher of the samaj and ring them straight away. Each entry now
-- carries a phone number and, if given, an address, and there are more groups.
--
--   who may read     anyone, signed in or not; approved entries only
--   who may add      anyone, signed in or not
--   who approves     an admin; until then nobody else sees the entry, so a
--                    stranger's number cannot be put on a public page
--   who may remove   an admin, or the approved family that added it
--
-- An admin's own addition shows at once. Entries from before this were added
-- by approved families and shown at once, so they count as approved.
--
-- The opening screen reads only the count per group; a group's people are read
-- when someone opens it, so the free plan's egress is spent on what is looked
-- at. No policies: the table is still read and written only by the functions
-- below, and the audit trigger records every change (with no actor when the
-- one adding was not signed in).
-- ---------------------------------------------------------------------------

-- The groups, in one place for the table's check and the add function.
-- lib/samaj-directory.ts lists the same ids with their labels.
create or replace function app.is_directory_category(p_category text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_category in (
    'committee', 'doctors', 'lawyers', 'teachers', 'accountants', 'engineers',
    'textile', 'zari', 'brokers', 'chemical', 'home_business',
    'business', 'political', 'government', 'other'
  )
$$;

alter table public.samaj_directory_entries
  drop constraint samaj_directory_entries_category_check;

alter table public.samaj_directory_entries
  add constraint samaj_directory_entries_category_check
    check (app.is_directory_category(category)),
  add column phone text check (phone ~ '^[6-9][0-9]{9}$'),
  add column address text check (char_length(btrim(address)) between 2 and 200),
  add column approved_at timestamptz,
  add column approved_by uuid references public.accounts (id) on delete set null;

comment on column public.samaj_directory_entries.approved_at is
  'When an admin let it show. Null: waiting, and seen by admins only.';

update public.samaj_directory_entries set approved_at = created_at;

create index samaj_directory_entries_waiting
  on public.samaj_directory_entries (created_at) where approved_at is null;

-- The old read returned every group with no phone, and only to members.
drop function public.samaj_directory();
drop function public.add_samaj_directory_entry(text, text, text);

-- ---------------------------------------------------------------- counts ---
create or replace function public.samaj_directory_counts()
returns table (category text, people integer)
language sql
stable
security definer
set search_path = ''
as $$
  select e.category, count(*)::integer
    from public.samaj_directory_entries e
   where e.approved_at is not null
   group by e.category
$$;

revoke execute on function public.samaj_directory_counts() from public;
grant execute on function public.samaj_directory_counts() to anon, authenticated, service_role;

-- ------------------------------------------------------------------ read ---
-- One group's approved people. `removable` lets the screen offer a remove
-- button, under the same test remove_samaj_directory_entry applies.
create or replace function public.samaj_directory(p_category text)
returns table (
  id        uuid,
  name      text,
  role      text,
  phone     text,
  address   text,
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
    select e.id, e.name, e.role, e.phone, e.address,
           v_admin or (v_owner and e.added_by is not distinct from v_me)
      from public.samaj_directory_entries e
     where e.category = p_category
       and e.approved_at is not null
     order by lower(e.name), e.created_at;
end
$$;

revoke execute on function public.samaj_directory(text) from public;
grant execute on function public.samaj_directory(text) to anon, authenticated, service_role;

-- ------------------------------------------------------------------- add ---
-- True when the entry shows at once (an admin added it); false when it waits
-- for an admin.
create or replace function public.add_samaj_directory_entry(
  p_category text,
  p_name     text,
  p_role     text,
  p_phone    text,
  p_address  text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me      uuid := app.acting_account_id();
  v_admin   boolean := app.is_admin();
  v_name    text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_role    text := regexp_replace(btrim(coalesce(p_role, '')), '\s+', ' ', 'g');
  v_address text := nullif(regexp_replace(btrim(coalesce(p_address, '')), '\s+', ' ', 'g'), '');
  v_phone   text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
begin
  if not coalesce(app.is_directory_category(p_category), false) then
    raise exception 'invalid: category' using errcode = 'P0001';
  end if;
  if char_length(v_name) not between 2 and 80 then
    raise exception 'invalid: name' using errcode = 'P0001';
  end if;
  if char_length(v_role) not between 2 and 120 then
    raise exception 'invalid: role' using errcode = 'P0001';
  end if;
  -- Written as +91 98250 35380 or 098250 35380, it is the same mobile.
  if v_phone ~ '^(91|0)[6-9][0-9]{9}$' then
    v_phone := right(v_phone, 10);
  end if;
  if v_phone !~ '^[6-9][0-9]{9}$' then
    raise exception 'invalid: phone' using errcode = 'P0001';
  end if;
  if char_length(v_address) not between 2 and 200 then
    raise exception 'invalid: address' using errcode = 'P0001';
  end if;

  if not v_admin then
    if v_me is not null
       and (select count(*) from public.samaj_directory_entries where added_by = v_me) >= 50 then
      raise exception 'invalid: limit' using errcode = 'P0001';
    end if;
    -- shortcut: one cap for everyone waiting, since a visitor who is not signed
    -- in cannot be told apart from another; per-visitor limits if it fills up.
    if (select count(*) from public.samaj_directory_entries where approved_at is null) >= 200 then
      raise exception 'invalid: busy' using errcode = 'P0001';
    end if;
  end if;

  if exists (
    select 1 from public.samaj_directory_entries e
     where e.category = p_category
       and (e.phone = v_phone
            or (lower(btrim(e.name)) = lower(v_name) and lower(btrim(e.role)) = lower(v_role)))
  ) then
    raise exception 'conflict: already listed' using errcode = '23505';
  end if;

  insert into public.samaj_directory_entries
    (category, name, role, phone, address, added_by, approved_at, approved_by)
  values (
    p_category, v_name, v_role, v_phone, v_address, v_me,
    case when v_admin then now() end,
    case when v_admin then app.current_account_id() end
  );

  return v_admin;
end
$$;

revoke execute on function public.add_samaj_directory_entry(text, text, text, text, text) from public;
grant execute on function public.add_samaj_directory_entry(text, text, text, text, text)
  to anon, authenticated, service_role;

-- --------------------------------------------------------------- waiting ---
create or replace function public.admin_samaj_directory_waiting()
returns table (
  id          uuid,
  category    text,
  name        text,
  role        text,
  phone       text,
  address     text,
  from_family boolean,
  created_at  timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.is_admin() then
    raise exception 'forbidden: admins only' using errcode = '42501';
  end if;

  return query
    select e.id, e.category, e.name, e.role, e.phone, e.address, e.added_by is not null, e.created_at
      from public.samaj_directory_entries e
     where e.approved_at is null
     order by e.created_at;
end
$$;

revoke execute on function public.admin_samaj_directory_waiting() from public, anon;
grant execute on function public.admin_samaj_directory_waiting() to authenticated, service_role;

-- --------------------------------------------------------------- approve ---
-- Turning one down is remove_samaj_directory_entry, which admins may use on
-- any entry.
create or replace function public.admin_approve_samaj_directory_entry(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not app.is_admin() then
    raise exception 'forbidden: admins only' using errcode = '42501';
  end if;

  update public.samaj_directory_entries
     set approved_at = now(), approved_by = app.current_account_id()
   where id = p_id and approved_at is null;
  if not found then
    raise exception 'not_found: no such waiting entry' using errcode = 'P0002';
  end if;
end
$$;

revoke execute on function public.admin_approve_samaj_directory_entry(uuid) from public, anon;
grant execute on function public.admin_approve_samaj_directory_entry(uuid) to authenticated, service_role;
