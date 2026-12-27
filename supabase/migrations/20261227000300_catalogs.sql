-- ---------------------------------------------------------------------------
-- બિઝનેસ કેટલોગ: a page for a samaj member's own business, with its photos,
-- to share with everyone (2026-12-27).
--
-- The samaj asked for this so that someone who, say, bakes cakes can show them
-- with prices and send one link. As in the directory and jobs, nobody needs to
-- log in, and an admin approves what goes on a public page:
--
--   data    what everyone sees; null until it is first approved
--   draft   what its owner last sent, waiting for an admin; null when none is
--
-- so an edit to an approved catalog waits while the approved one stays up.
--
-- Its owner is whoever holds the key handed out when it was made (kept in that
-- phone's cookie; only its hash is here), or the approved family signed in
-- when it was made. An admin may do everything.
--
-- Photos are in their own private bucket, served from /media/catalog. The free
-- plan has 1 GB of storage and the bureau already used 590 MB of it, so this
-- bucket stops taking photos at 100 MB (public.catalog_room). A photo no
-- catalog uses any more is deleted by the nightly upkeep.
--
-- No policies: the table is read and written only by the functions below, and
-- the bucket only by the app server.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalog-photos', 'catalog-photos', false, 614400, array['image/jpeg'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create table public.catalogs (
  id          uuid primary key default gen_random_uuid(),
  -- The end of its link, /catalog/3fa9c1d2.
  slug        text not null unique default left(md5(gen_random_uuid()::text), 8),
  key_hash    text not null,
  data        jsonb,
  draft       jsonb,
  added_by    uuid references public.accounts (id) on delete set null,
  approved_at timestamptz,
  approved_by uuid references public.accounts (id) on delete set null,
  created_at  timestamptz not null default now(),
  constraint catalogs_not_empty check (data is not null or draft is not null)
);

comment on table public.catalogs is
  'Business catalogs people make and share (/catalog). `data` is public, `draft` waits for an admin; see 20261227000300.';

alter table public.catalogs enable row level security;

create trigger catalogs_audit
  after insert or update or delete on public.catalogs
  for each row execute function app.audit_change();

-- ----------------------------------------------------------------- checks ---
create or replace function app.catalog_key_hash(p_key text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(sha256(convert_to(p_key, 'UTF8')), 'hex')
$$;

-- What a catalog may hold, tidied; raises `invalid: <field>` otherwise.
create or replace function app.clean_catalog(p_data jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_name  text := regexp_replace(btrim(coalesce(p_data ->> 'name', '')), '\s+', ' ', 'g');
  v_place text := regexp_replace(btrim(coalesce(p_data ->> 'place', '')), '\s+', ' ', 'g');
  v_about text := btrim(coalesce(p_data ->> 'about', ''), E' \t\r\n');
  v_phone text := regexp_replace(coalesce(p_data ->> 'phone', ''), '\D', '', 'g');
  v_item  jsonb;
  v_title text;
  v_price text;
  v_items jsonb := '[]'::jsonb;
begin
  if char_length(v_name) not between 2 and 60 then
    raise exception 'invalid: name' using errcode = 'P0001';
  end if;
  if char_length(v_place) not between 2 and 80 then
    raise exception 'invalid: place' using errcode = 'P0001';
  end if;
  if char_length(v_about) > 600 then
    raise exception 'invalid: about' using errcode = 'P0001';
  end if;
  if v_phone ~ '^(91|0)[6-9][0-9]{9}$' then
    v_phone := right(v_phone, 10);
  end if;
  if v_phone !~ '^[6-9][0-9]{9}$' then
    raise exception 'invalid: phone' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_data -> 'items') is distinct from 'array'
     or jsonb_array_length(p_data -> 'items') not between 1 and 10 then
    raise exception 'invalid: items' using errcode = 'P0001';
  end if;

  for v_item in select value from jsonb_array_elements(p_data -> 'items') loop
    v_title := regexp_replace(btrim(coalesce(v_item ->> 'name', '')), '\s+', ' ', 'g');
    v_price := regexp_replace(btrim(coalesce(v_item ->> 'price', '')), '\s+', ' ', 'g');
    if coalesce(v_item ->> 'photo', '') !~ '^[0-9a-f-]{36}\.jpg$'
       or char_length(v_title) not between 2 and 60
       or char_length(v_price) > 40 then
      raise exception 'invalid: items' using errcode = 'P0001';
    end if;
    v_items := v_items || jsonb_build_object('photo', v_item ->> 'photo', 'name', v_title, 'price', v_price);
  end loop;

  return jsonb_build_object('name', v_name, 'place', v_place, 'about', v_about, 'phone', v_phone, 'items', v_items);
end
$$;

-- Whether the caller made this catalog: by the key, or signed in as its family.
create or replace function app.owns_catalog(p_row public.catalogs, p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(p_row.key_hash = app.catalog_key_hash(p_key), false)
      or (p_row.added_by is not null
          and app.has_member_access()
          and p_row.added_by is not distinct from app.acting_account_id())
$$;

-- ------------------------------------------------------------------- list ---
-- Approved catalogs, newest first, with only what a card and the search need.
-- An admin also gets every one with something waiting, on top.
create or replace function public.catalogs()
returns table (slug text, name text, place text, cover text, item_names text, items integer, waiting boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_admin boolean := app.is_admin();
begin
  return query
    select c.slug, s.shown ->> 'name', s.shown ->> 'place', s.shown -> 'items' -> 0 ->> 'photo',
           (select string_agg(i.value ->> 'name', ' ') from jsonb_array_elements(s.shown -> 'items') i),
           jsonb_array_length(s.shown -> 'items'),
           v_admin and c.draft is not null
      from public.catalogs c
     cross join lateral (select case when v_admin then coalesce(c.draft, c.data) else c.data end as shown) s
     where s.shown is not null
     order by (v_admin and c.draft is not null) desc, c.approved_at desc nulls last, c.created_at desc
     limit 300;
end
$$;

revoke execute on function public.catalogs() from public;
grant execute on function public.catalogs() to anon, authenticated, service_role;

-- -------------------------------------------------------------------- one ---
-- Null when there is none to show. Its owner and an admin also get what waits.
create or replace function public.catalog(p_slug text, p_key text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_row   public.catalogs;
  v_admin boolean := app.is_admin();
  v_own   boolean;
begin
  select * into v_row from public.catalogs c where c.slug = p_slug;
  if v_row.id is null then
    return null;
  end if;
  v_own := app.owns_catalog(v_row, p_key);
  if v_row.data is null and not v_own and not v_admin then
    return null;
  end if;
  return jsonb_build_object(
    'slug', v_row.slug,
    'data', v_row.data,
    'draft', case when v_own or v_admin then v_row.draft end,
    'editable', v_own or v_admin,
    'admin', v_admin);
end
$$;

revoke execute on function public.catalog(text, text) from public;
grant execute on function public.catalog(text, text) to anon, authenticated, service_role;

-- ------------------------------------------------------------------- save ---
-- Makes a catalog, or changes one when p_slug names it. Returns its slug, and
-- the key only when it was made.
create or replace function public.save_catalog(p_data jsonb, p_slug text default null, p_key text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin boolean := app.is_admin();
  v_data  jsonb := app.clean_catalog(p_data);
  v_key   text := gen_random_uuid()::text;
  v_row   public.catalogs;
begin
  if p_slug is null then
    -- shortcut: one cap for everyone waiting, as in the directory.
    if not v_admin and (select count(*) from public.catalogs c where c.data is null) >= 50 then
      raise exception 'invalid: busy' using errcode = 'P0001';
    end if;
    insert into public.catalogs (key_hash, data, draft, added_by, approved_at, approved_by)
    values (
      app.catalog_key_hash(v_key),
      case when v_admin then v_data end,
      case when not v_admin then v_data end,
      app.acting_account_id(),
      case when v_admin then now() end,
      case when v_admin then app.current_account_id() end)
    returning * into v_row;
    return jsonb_build_object('slug', v_row.slug, 'key', v_key, 'live', v_admin);
  end if;

  select * into v_row from public.catalogs c where c.slug = p_slug for update;
  if v_row.id is null then
    raise exception 'not_found: no such catalog' using errcode = 'P0002';
  end if;
  if not (v_admin or app.owns_catalog(v_row, p_key)) then
    raise exception 'forbidden: only the one who made it, or an admin, may change it' using errcode = '42501';
  end if;

  if v_admin then
    update public.catalogs
       set data = v_data, draft = null, approved_at = now(), approved_by = app.current_account_id()
     where id = v_row.id;
  else
    update public.catalogs set draft = v_data where id = v_row.id;
  end if;
  return jsonb_build_object('slug', v_row.slug, 'live', v_admin);
end
$$;

revoke execute on function public.save_catalog(jsonb, text, text) from public;
grant execute on function public.save_catalog(jsonb, text, text) to anon, authenticated, service_role;

-- ----------------------------------------------------------------- decide ---
-- Turning down a change keeps the approved catalog; turning down a new one
-- deletes it.
create or replace function public.admin_decide_catalog(p_slug text, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.catalogs;
begin
  if not app.is_admin() then
    raise exception 'forbidden: admins only' using errcode = '42501';
  end if;
  select * into v_row from public.catalogs c where c.slug = p_slug and c.draft is not null for update;
  if v_row.id is null then
    raise exception 'not_found: nothing waiting' using errcode = 'P0002';
  end if;

  if p_approve then
    update public.catalogs
       set data = draft, draft = null, approved_at = now(), approved_by = app.current_account_id()
     where id = v_row.id;
  elsif v_row.data is not null then
    update public.catalogs set draft = null where id = v_row.id;
  else
    delete from public.catalogs where id = v_row.id;
  end if;
end
$$;

revoke execute on function public.admin_decide_catalog(text, boolean) from public, anon;
grant execute on function public.admin_decide_catalog(text, boolean) to authenticated, service_role;

-- ----------------------------------------------------------------- remove ---
create or replace function public.remove_catalog(p_slug text, p_key text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.catalogs;
begin
  select * into v_row from public.catalogs c where c.slug = p_slug for update;
  if v_row.id is null then
    raise exception 'not_found: no such catalog' using errcode = 'P0002';
  end if;
  if not (app.is_admin() or app.owns_catalog(v_row, p_key)) then
    raise exception 'forbidden: only the one who made it, or an admin, may delete it' using errcode = '42501';
  end if;
  delete from public.catalogs where id = v_row.id;
end
$$;

revoke execute on function public.remove_catalog(text, text) from public;
grant execute on function public.remove_catalog(text, text) to anon, authenticated, service_role;

-- ----------------------------------------------------------------- photos ---
-- Asked by the app server before it stores a photo: room under 100 MB, and
-- not a flood (the photos of about fifteen catalogs in an hour).
create or replace function public.catalog_room()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0) < 100 * 1024 * 1024
     and count(*) filter (where o.created_at > now() - interval '1 hour') < 150
    from storage.objects o
   where o.bucket_id = 'catalog-photos'
$$;

revoke execute on function public.catalog_room() from public, anon, authenticated;
grant execute on function public.catalog_room() to service_role;

revoke execute on function app.catalog_key_hash(text) from public, anon, authenticated;
revoke execute on function app.clean_catalog(jsonb) from public, anon, authenticated;
revoke execute on function app.owns_catalog(public.catalogs, text) from public, anon, authenticated;

-- As in 20261012000200, with the catalog photos no catalog uses.
create or replace function app.unused_files(p_limit integer default 500)
returns table (bucket_id text, name text, bytes bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select o.bucket_id, o.name, coalesce((o.metadata ->> 'size')::bigint, 0)
    from storage.objects o
   where o.bucket_id in ('candidate-photos', 'kundali', 'certificates', 'catalog-photos')
     and o.created_at < now() - interval '7 days'
     and not exists (
       select 1
         from public.candidate_media m
        where m.bucket_id = o.bucket_id
          and (m.deleted_at is null or m.deleted_at > now() - interval '30 days')
          and (
            m.storage_path = o.name
            or (o.name like '%.thumb.jpg'
                and regexp_replace(m.storage_path, '\.[a-z0-9]*$', '') || '.thumb.jpg' = o.name)
          )
     )
     and not exists (
       select 1
         from public.application_documents d
        where d.bucket_id = o.bucket_id
          and d.storage_path = o.name
          and (d.deleted_at is null or d.deleted_at > now() - interval '30 days')
     )
     and not (o.bucket_id = 'catalog-photos' and exists (
       select 1
         from public.catalogs c
        where position(o.name in concat(c.data -> 'items', c.draft -> 'items')) > 0
     ))
   order by o.created_at
   limit greatest(1, least(coalesce(p_limit, 500), 1000))
$$;
