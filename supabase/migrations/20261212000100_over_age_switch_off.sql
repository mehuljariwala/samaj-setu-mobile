-- ---------------------------------------------------------------------------
-- The boys and girls past 32 leave the site for the samaj's WhatsApp group.
--
-- The samaj asked on 2026-12-12: "32 વર્ષથી ઉપરના તમામ સભ્યોનો ... લિસ્ટ આપના
-- સોફ્ટવેર માંથી બંધ કરીને whatsapp ગ્રુપમાં ટ્રાન્સફર કરવાનું છે છોકરો અને
-- છોકરીઓના બંને માટે". So an admin gets the list, with the family's numbers to
-- add to the group, and one button that switches those families off (બંધ).
--
-- Past 32 is the line new registration already stops at (20261206000100): a
-- day after the 32nd birthday, by India's date.
--
-- Switching off is the ordinary `disabled` status (20260929000100,
-- 20261021000300), so nothing new is hidden or lost: the profile leaves
-- Discover, the family may still sign in to its own biodata, and an admin can
-- switch it back on from User management.
--
-- A profile leaves Discover only once every account that runs it is off
-- (app.set_candidate_discoverability). So a profile is switched off only when
-- none of its accounts also runs a younger profile, or is staff; otherwise the
-- list says so and leaves it to the admin, rather than hiding a younger
-- brother or sister with it.
-- ---------------------------------------------------------------------------

create or replace function app.past_join_age(p_dob date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_dob < ((now() at time zone 'Asia/Kolkata')::date - interval '32 years')::date
$$;

comment on function app.past_join_age(date) is
  'Past the 32nd birthday by India''s date: too old to register (app.join_age_ok). See 20261212000100.';

-- ------------------------------------------------------------- the list ----
create or replace function public.admin_over_age()
returns table (
  candidate_id  uuid,
  public_code   text,
  full_name     text,
  gender        public.gender,
  date_of_birth date,
  age           integer,
  city          text,
  stage         text,
  phones        text[],
  switch_off    boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.is_admin() then
    raise exception 'forbidden: only an admin can see this list' using errcode = '42501';
  end if;

  return query
  select
    f.candidate_id, f.public_code, f.full_name, c.gender, c.date_of_birth,
    extract(year from age((now() at time zone 'Asia/Kolkata')::date, c.date_of_birth))::integer,
    f.city, f.stage,
    array_agg(distinct a.phone),
    bool_and(
      not exists (select 1 from public.account_roles r where r.account_id = a.id)
      and not exists (
        select 1
          from public.candidate_memberships m2
          join public.candidates c2 on c2.id = m2.candidate_id
         where m2.account_id = a.id and m2.revoked_at is null
           and c2.deleted_at is null and not app.past_join_age(c2.date_of_birth))
    )
  from app.family_stages() f
  join public.candidates c on c.id = f.candidate_id
  join public.candidate_memberships m on m.candidate_id = c.id and m.revoked_at is null
  -- Only accounts still on: a family already switched off is already off the site.
  join public.accounts a on a.id = m.account_id and a.status = 'active'
  where app.past_join_age(c.date_of_birth)
    and c.match_found_at is null
  group by f.candidate_id, f.public_code, f.full_name, c.gender, c.date_of_birth, f.city, f.stage
  order by c.gender, c.date_of_birth;
end
$$;

-- --------------------------------------------------------- switch off -----
create or replace function public.admin_switch_off_over_age()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_account  uuid;
  v_accounts integer := 0;
  v_profiles integer;
begin
  if not app.is_admin() then
    raise exception 'forbidden: only an admin can switch families off' using errcode = '42501';
  end if;

  select count(*) into v_profiles from public.admin_over_age() o where o.switch_off;

  for v_account in
    select distinct m.account_id
      from public.admin_over_age() o
      join public.candidate_memberships m on m.candidate_id = o.candidate_id and m.revoked_at is null
      join public.accounts a on a.id = m.account_id and a.status = 'active'
     where o.switch_off
  loop
    -- The ordinary switch-off: its checks, its event on the family's timeline.
    perform public.admin_set_account_status(
      v_account, 'disabled', '32 વર્ષથી ઉપર: સમાજના WhatsApp ગ્રુપમાં ખસેડ્યા');
    v_accounts := v_accounts + 1;
  end loop;

  return jsonb_build_object('profiles', v_profiles, 'accounts', v_accounts);
end
$$;

revoke execute on function app.past_join_age(date) from public, anon;
revoke execute on function public.admin_over_age() from public, anon;
revoke execute on function public.admin_switch_off_over_age() from public, anon;
grant execute on function public.admin_over_age() to authenticated, service_role;
grant execute on function public.admin_switch_off_over_age() to authenticated, service_role;
