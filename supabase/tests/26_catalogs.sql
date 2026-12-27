-- ---------------------------------------------------------------------------
-- Business catalogs (20261227000300): anyone makes one, an admin approves it,
-- the key or the family's account edits it, an edit waits while the approved
-- one stays up, and photos have a cap and are cleaned up.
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

create or replace function pg_temp.cakes(p_name text, p_photo text default '11111111-1111-4111-8111-111111111111.jpg')
returns jsonb language sql as $$
  select jsonb_build_object('name', p_name, 'place', ' ઉધના,  સુરત ', 'phone', '+91 98250 35380', 'about', E' ઓર્ડરથી કેક\nએક દિવસ પહેલાં જણાવો ',
    'extra', 'dropped', 'items', jsonb_build_array(jsonb_build_object('photo', p_photo, 'name', ' ચૉકલેટ  કેક ', 'price', '₹450', 'x', 1)))
$$;

do $$
declare
  v_admin  uuid := '00000000-0000-4000-8000-000000000002';
  v_rajesh uuid := '00000000-0000-4000-8000-000000000010';
  v_nidhi  uuid := '00000000-0000-4000-8000-000000000014';
  v_new    jsonb;
  v_slug   text;
  v_key    text;
  v_seen   jsonb;
  i        integer;
begin
  perform pg_temp.ok(not has_function_privilege('anon', 'public.admin_decide_catalog(text, boolean)', 'execute')
                     and not has_function_privilege('authenticated', 'public.catalog_room()', 'execute')
                     and not has_table_privilege('anon', 'public.catalogs', 'select'),
    'a visitor cannot approve, ask for room or read the table');

  -- ------------------------------------------------- made by a visitor ---
  perform pg_temp.as_user(null);
  v_new := public.save_catalog(pg_temp.cakes('રીના  કેક'));
  v_slug := v_new ->> 'slug';
  v_key := v_new ->> 'key';
  perform pg_temp.ok(v_slug ~ '^[0-9a-f]{8}$' and char_length(v_key) = 36 and not (v_new ->> 'live')::boolean,
    'a visitor makes one, gets its link and key, and it waits');
  perform pg_temp.ok((select draft = '{"name": "રીના કેક", "place": "ઉધના, સુરત", "phone": "9825035380", "about": "ઓર્ડરથી કેક\nએક દિવસ પહેલાં જણાવો",
      "items": [{"photo": "11111111-1111-4111-8111-111111111111.jpg", "name": "ચૉકલેટ કેક", "price": "₹450"}]}'::jsonb
      from public.catalogs where slug = v_slug), 'it is stored tidied, with nothing else that was sent');
  perform pg_temp.ok((select key_hash <> v_key from public.catalogs where slug = v_slug), 'the key itself is not stored');
  perform pg_temp.ok(not exists (select 1 from public.catalogs()) and public.catalog(v_slug) is null
                     and public.catalog(v_slug, 'wrong') is null, 'nobody else sees it');
  v_seen := public.catalog(v_slug, v_key);
  perform pg_temp.ok((v_seen ->> 'editable')::boolean and v_seen -> 'data' = 'null'::jsonb and v_seen -> 'draft' ->> 'name' = 'રીના કેક',
    'its maker does, with the key');
  perform pg_temp.ok(pg_temp.refused(v_rajesh, format('select public.admin_decide_catalog(%L, true)', v_slug)) = 'forbidden',
    'a family cannot approve it');

  -- ------------------------------------------------------------ approved ---
  perform pg_temp.as_user(v_admin);
  perform pg_temp.ok((select waiting from public.catalogs() where slug = v_slug), 'an admin sees it waiting');
  perform public.admin_decide_catalog(v_slug, true);
  perform pg_temp.as_user(null);
  perform pg_temp.ok((select name = 'રીના કેક' and cover = '11111111-1111-4111-8111-111111111111.jpg' and items = 1 and not waiting
                        from public.catalogs() where slug = v_slug), 'once approved, everyone sees it listed');
  perform pg_temp.ok((select not (c ->> 'editable')::boolean and c -> 'data' ->> 'phone' = '9825035380' from public.catalog(v_slug) c),
    'and can open it, not change it');

  -- ------------------------------------------------------------- changed ---
  perform pg_temp.ok(pg_temp.refused(null, format('select public.save_catalog(pg_temp.cakes(%L), %L, %L)', 'ચોરી', v_slug, 'wrong')) = 'forbidden'
                     and pg_temp.refused(null, format('select public.save_catalog(pg_temp.cakes(%L), %L)', 'ચોરી', v_slug)) = 'forbidden'
                     and pg_temp.refused(v_rajesh, format('select public.remove_catalog(%L)', v_slug)) = 'forbidden',
    'nobody changes or deletes it without the key');
  perform pg_temp.as_user(null);
  v_new := public.save_catalog(pg_temp.cakes('રીના કેક શોપ', '22222222-2222-4222-8222-222222222222.jpg'), v_slug, v_key);
  perform pg_temp.ok(not v_new ? 'key', 'a change does not hand the key out again');
  perform pg_temp.ok((select c -> 'data' ->> 'name' = 'રીના કેક' and c -> 'draft' = 'null'::jsonb from public.catalog(v_slug) c)
                     and (select name = 'રીના કેક' from public.catalogs() where slug = v_slug),
    'a change waits, and everyone still sees the approved one');
  perform pg_temp.as_user(v_admin);
  perform public.admin_decide_catalog(v_slug, false);
  perform pg_temp.ok((select data ->> 'name' = 'રીના કેક' and draft is null from public.catalogs where slug = v_slug),
    'turning a change down keeps the approved one');
  perform public.save_catalog(pg_temp.cakes('એડમિને સુધાર્યું'), v_slug);
  perform pg_temp.ok((select data ->> 'name' = 'એડમિને સુધાર્યું' and draft is null from public.catalogs where slug = v_slug),
    'an admin''s change shows at once');

  -- -------------------------------------------------------- a family's own ---
  perform pg_temp.as_user(v_nidhi);
  v_new := public.save_catalog(pg_temp.cakes('નિધિ મહેંદી'));
  perform pg_temp.ok((public.catalog(v_new ->> 'slug') ->> 'editable')::boolean, 'a signed-in family owns its own without the key');
  perform pg_temp.as_user(v_admin);
  perform public.admin_decide_catalog(v_new ->> 'slug', false);
  perform pg_temp.ok(not exists (select 1 from public.catalogs where slug = v_new ->> 'slug'), 'turning a new one down deletes it');

  -- -------------------------------------------------------------- checks ---
  perform pg_temp.ok(pg_temp.refused(null, $q$select public.save_catalog(pg_temp.cakes(' '))$q$) = 'invalid', 'a name is required');
  perform pg_temp.ok(pg_temp.refused(null, $q$select public.save_catalog(pg_temp.cakes('કેક', '../secret.jpg'))$q$) = 'invalid', 'a photo is one of ours');
  perform pg_temp.ok(pg_temp.refused(null, $q$select public.save_catalog(pg_temp.cakes('કેક') || '{"items": []}')$q$) = 'invalid', 'at least one item');
  perform pg_temp.ok(pg_temp.refused(null, $q$select public.save_catalog(pg_temp.cakes('કેક') || '{"items": "x"}')$q$) = 'invalid', 'items are a list');
  perform pg_temp.ok(pg_temp.refused(null, $q$select public.save_catalog(null)$q$) = 'invalid', 'nothing is refused, not an error');
  perform pg_temp.ok(pg_temp.refused(null, $q$select public.save_catalog(pg_temp.cakes('કેક') || jsonb_build_object('items',
      (select jsonb_agg(pg_temp.cakes('x') -> 'items' -> 0) from generate_series(1, 11))))$q$) = 'invalid', 'at most ten items');

  -- -------------------------------------------------------------- photos ---
  delete from storage.objects;
  insert into storage.objects (bucket_id, name, metadata, created_at) values
    ('catalog-photos', '11111111-1111-4111-8111-111111111111.jpg', '{"size": 100000}', now() - interval '8 days'),
    ('catalog-photos', '33333333-3333-4333-8333-333333333333.jpg', '{"size": 100000}', now() - interval '8 days'),
    ('catalog-photos', '44444444-4444-4444-8444-444444444444.jpg', '{"size": 100000}', now());
  perform pg_temp.ok((select array_agg(name) = array['33333333-3333-4333-8333-333333333333.jpg'] from app.unused_files()),
    'only an old photo that no catalog uses is cleaned up');
  perform pg_temp.ok(public.catalog_room(), 'there is room');
  update storage.objects set metadata = '{"size": 105000000}' where name like '4%';
  perform pg_temp.ok(not public.catalog_room(), 'until 100 MB are used');
  delete from storage.objects;

  -- --------------------------------------------------------------- limit ---
  perform pg_temp.as_user(null);
  perform public.remove_catalog(v_slug, v_key);
  perform pg_temp.ok(not exists (select 1 from public.catalogs where slug = v_slug), 'its maker deletes it with the key');
  for i in 1..50 loop perform public.save_catalog(pg_temp.cakes('દુકાન ' || i)); end loop;
  perform pg_temp.ok(pg_temp.refused(null, $q$select public.save_catalog(pg_temp.cakes('વધુ'))$q$) = 'invalid',
    'once 50 are waiting, more wait until an admin catches up');

  delete from public.catalogs;
  perform set_config('request.jwt.claims', null, false);
  raise notice 'catalog assertions passed';
end
$$;
