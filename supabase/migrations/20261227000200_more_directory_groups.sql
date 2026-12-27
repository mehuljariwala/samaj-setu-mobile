-- ---------------------------------------------------------------------------
-- Five more groups in the samaj directory (2026-12-27).
--
-- "Other services" had filled up with insurance and loan advisers, repairers,
-- photographers, travel agents and car sellers, whom nobody would look for
-- there. Each gets a group of its own. The table's check calls this function,
-- so replacing it is enough; lib/samaj-directory.ts has the labels.
-- ---------------------------------------------------------------------------

create or replace function app.is_directory_category(p_category text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_category in (
    'committee', 'doctors', 'lawyers', 'teachers', 'accountants', 'finance',
    'engineers', 'electrical', 'textile', 'zari', 'brokers', 'chemical',
    'home_business', 'business', 'media', 'travel', 'vehicles',
    'political', 'government', 'other'
  )
$$;
