-- ---------------------------------------------------------------------------
-- The samaj directory on home (2026-11-03).
--
-- Five groups of people from the samaj a family may want to reach: business
-- people, doctors, lawyers, people in political parties, and people working in
-- government offices. It starts empty and the families fill it in: each entry
-- is a name and the role, firm or office that goes with it. Nothing else, so
-- no phone numbers or addresses end up in a list every member reads.
--
--   who may read     any approved family (the same test as Discover), and staff
--   who may add      any approved family, and admins
--   who may remove   the family that added it, and admins
--
-- An entry shows at once; there is no review queue. A family that opened the
-- account in support mode (20261024000100) adds and removes as that family.
-- Each family may keep up to 50 entries, so one account cannot flood the list.
--
-- No policies: the table is read and written only by the functions below, and
-- the audit trigger records every change under the login that made it.
-- ---------------------------------------------------------------------------

create table public.samaj_directory_entries (
  id          uuid primary key default gen_random_uuid(),
  category    text not null
              check (category in ('business', 'doctors', 'lawyers', 'political', 'government')),
  name        text not null check (char_length(btrim(name)) between 2 and 80),
  role        text not null check (char_length(btrim(role)) between 2 and 120),
  added_by    uuid references public.accounts (id) on delete set null,
  created_at  timestamptz not null default now()
);

comment on table public.samaj_directory_entries is
  'People of the samaj by group, shown on home. Added by families; see 20261103000100.';

-- The same person twice in one group is a double tap, not a second entry.
create unique index samaj_directory_entries_once
  on public.samaj_directory_entries (category, lower(btrim(name)), lower(btrim(role)));

create index samaj_directory_entries_added_by
  on public.samaj_directory_entries (added_by);

alter table public.samaj_directory_entries enable row level security;

create trigger samaj_directory_entries_audit
  after insert or update or delete on public.samaj_directory_entries
  for each row execute function app.audit_change();

-- ------------------------------------------------------------------ read ---
-- `mine` is what lets the screen offer a remove button; `removable` adds the
-- admins, who may take down anything.
create or replace function public.samaj_directory()
returns table (
  id         uuid,
  category   text,
  name       text,
  role       text,
  mine       boolean,
  removable  boolean,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me    uuid := app.acting_account_id();
  v_admin boolean := app.is_admin();
begin
  if not (app.has_member_access() or app.is_staff()) then
    raise exception 'forbidden: the directory is for approved families'
      using errcode = '42501';
  end if;

  return query
    select e.id, e.category, e.name, e.role,
           coalesce(e.added_by = v_me, false),
           v_admin or coalesce(e.added_by = v_me, false),
           e.created_at
      from public.samaj_directory_entries e
     order by e.category, lower(e.name), e.created_at;
end
$$;

revoke execute on function public.samaj_directory() from public, anon;
grant execute on function public.samaj_directory() to authenticated, service_role;

-- ------------------------------------------------------------------- add ---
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
     or p_category not in ('business', 'doctors', 'lawyers', 'political', 'government') then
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

revoke execute on function public.add_samaj_directory_entry(text, text, text) from public, anon;
grant execute on function public.add_samaj_directory_entry(text, text, text) to authenticated, service_role;

-- ---------------------------------------------------------------- remove ---
create or replace function public.remove_samaj_directory_entry(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entry public.samaj_directory_entries;
begin
  select * into v_entry from public.samaj_directory_entries where id = p_id for update;
  if v_entry.id is null then
    raise exception 'not_found: no such entry' using errcode = 'P0002';
  end if;

  if not (app.is_admin()
          or (app.has_member_access()
              and v_entry.added_by is not null
              and v_entry.added_by = app.acting_account_id())) then
    raise exception 'forbidden: only the family that added it, or an admin, may remove it'
      using errcode = '42501';
  end if;

  delete from public.samaj_directory_entries where id = p_id;
end
$$;

revoke execute on function public.remove_samaj_directory_entry(uuid) from public, anon;
grant execute on function public.remove_samaj_directory_entry(uuid) to authenticated, service_role;
