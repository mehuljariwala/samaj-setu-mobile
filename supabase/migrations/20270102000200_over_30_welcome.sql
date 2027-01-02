-- ---------------------------------------------------------------------------
-- Boys and girls over 30 are welcome again, and a boy of 30 or more is only
-- introduced to girls near his age (the samaj, 2027-01-02).
--
--   * Registration asks only that they are 18 (it stopped at the 32nd birthday
--     from 20261206000100 and at the 30th from 20261227000400).
--   * A boy of 30 or more and a girl more than 3 years younger are not shown to
--     each other: at 30 he sees girls of 27 and up, and any older girl. Boys
--     under 30 see everyone as before.
--
-- Ages are the whole years the profiles show, by India's date, so what a
-- family counts on the screen is what the rule counts. It works both ways:
-- otherwise she could write to a boy who cannot open her profile.
-- ---------------------------------------------------------------------------

create or replace function app.join_age_ok(p_dob date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_dob <= ((now() at time zone 'Asia/Kolkata')::date - interval '18 years')::date
$$;

comment on function app.join_age_ok(date) is
  'Whether a new registration may use this birth date: 18 or more, by India''s date. See 20270102000200.';

create or replace function app.outside_age_gap(p_one uuid, p_other uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_boy   integer;
  v_girl  integer;
begin
  select max(extract(year from age(v_today, c.date_of_birth))) filter (where c.gender = 'male'),
         max(extract(year from age(v_today, c.date_of_birth))) filter (where c.gender = 'female')
    into v_boy, v_girl
    from public.candidates c
   where c.id in (p_one, p_other);
  return coalesce(v_boy >= 30 and v_boy - v_girl > 3, false);
end
$$;

comment on function app.outside_age_gap(uuid, uuid) is
  'A boy of 30 or more and a girl more than 3 years younger. See 20270102000200.';
revoke execute on function app.outside_age_gap(uuid, uuid) from public, anon, authenticated;

-- As in 20260914001100, with the new reason.
create or replace function public.eligibility_explanation(p_verdict public.eligibility_verdict)
returns table (gu text, en text)
language sql
stable
as $$
  select t.gu, t.en from (values
    ('eligible', 'આ પરિચય શક્ય છે.', 'This introduction is possible.'),
    ('insufficient_information',
     'પૂરતી માહિતી ન હોવાથી નિયમો ચકાસી શકાયા નથી. મોસાળ સહિતની વિગતો પુષ્ટિ કરો.',
     'The rules could not be checked because information is missing. Please confirm the mosal and related details.'),
    ('excluded_self', 'આ તમારો પોતાનો પ્રોફાઇલ છે.', 'This is your own profile.'),
    ('excluded_same_household', 'આ બંને પ્રોફાઇલ એક જ પરિવારના છે.', 'Both profiles belong to the same family.'),
    ('excluded_gender', 'આ ડિરેક્ટરી વિરુદ્ધ લિંગના ઉમેદવારો બતાવે છે.', 'The directory introduces candidates of the opposite gender.'),
    ('excluded_age_gap', 'ઉંમરનો તફાવત 3 વર્ષથી વધુ છે.', 'The age difference is more than 3 years.'),
    ('excluded_shared_mosal', 'બંને પરિવારોનું મોસાળ એક જ છે.', 'Both families share the same mosal.'),
    ('excluded_sub_community', 'આ પરિવારે સમાન પેટા સમાજની શરત રાખી છે.', 'This family requires the same sub-community.'),
    ('excluded_sect', 'આ પરિવારે સમાન ભગત / જગતની શરત રાખી છે.', 'This family requires the same sect.'),
    ('excluded_blocked', 'આ પ્રોફાઇલ ઉપલબ્ધ નથી.', 'This profile is not available.'),
    ('not_discoverable', 'આ પ્રોફાઇલ હાલ પ્રકાશિત નથી.', 'This profile is not published at the moment.')
  ) as t(verdict, gu, en)
  where t.verdict = p_verdict::text
$$;

-- As in 20261004000700, with the age gap after the gender check.
create or replace function app.eligibility(p_viewer uuid, p_target uuid)
returns public.eligibility_verdict
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_viewer      public.candidates;
  v_target      public.candidates;
  v_viewer_cc   public.candidate_community;
  v_target_cc   public.candidate_community;
  v_prefs       public.family_preferences;
  v_rule_mosal  boolean;
  v_rule_gender boolean;
  v_incomplete  boolean := false;
begin
  if p_viewer is null or p_target is null then
    return 'insufficient_information';
  end if;

  if p_viewer = p_target then
    return 'excluded_self';
  end if;

  select * into v_viewer from public.candidates where id = p_viewer;
  select * into v_target from public.candidates where id = p_target;

  if v_viewer.id is null or v_target.id is null then
    return 'not_discoverable';
  end if;

  if exists (
    select 1
    from public.candidate_memberships a
    join public.candidate_memberships b on b.account_id = a.account_id
    where a.candidate_id = p_viewer and a.revoked_at is null
      and b.candidate_id = p_target and b.revoked_at is null
  ) then
    return 'excluded_same_household';
  end if;

  if exists (
    select 1 from public.candidate_blocks
    where (blocker_candidate_id = p_viewer and blocked_candidate_id = p_target)
       or (blocker_candidate_id = p_target and blocked_candidate_id = p_viewer)
  ) then
    return 'excluded_blocked';
  end if;

  select enabled into v_rule_gender from public.community_rules where code = 'opposite_gender';
  if coalesce(v_rule_gender, false) and v_viewer.gender = v_target.gender then
    return 'excluded_gender';
  end if;

  -- An interest still waiting or accepted began before, and is theirs to finish.
  if app.outside_age_gap(p_viewer, p_target) and not exists (
    select 1 from public.interests i
    where i.pair_low = least(p_viewer, p_target) and i.pair_high = greatest(p_viewer, p_target)
      and i.status in ('pending', 'accepted')
  ) then
    return 'excluded_age_gap';
  end if;

  select * into v_viewer_cc from public.candidate_community where candidate_id = p_viewer;
  select * into v_target_cc from public.candidate_community where candidate_id = p_target;

  -- ------------------------------------------------ universal: shared mosal
  select enabled into v_rule_mosal from public.community_rules where code = 'shared_mosal';
  if coalesce(v_rule_mosal, false) and not (v_viewer.is_sanatan or v_target.is_sanatan) then
    if v_viewer_cc.mosal_family_norm is null
       or v_target_cc.mosal_family_norm is null
       or v_viewer_cc.confirmed_at is null
       or v_target_cc.confirmed_at is null then
      v_incomplete := true;
    elsif v_viewer_cc.mosal_family_norm = v_target_cc.mosal_family_norm then
      return 'excluded_shared_mosal';
    end if;
  end if;

  -- --------------------------------------------- family preferences (viewer)
  select * into v_prefs from public.family_preferences where candidate_id = p_viewer;

  if coalesce(v_prefs.require_same_sub_community, false) then
    if v_viewer.is_sanatan or v_target.is_sanatan then
      return 'excluded_sub_community';
    elsif v_viewer_cc.sub_community is null or v_target_cc.sub_community is null then
      v_incomplete := true;
    elsif v_viewer_cc.sub_community <> v_target_cc.sub_community then
      return 'excluded_sub_community';
    end if;
  end if;

  if coalesce(v_prefs.require_same_sect, false) then
    if v_viewer_cc.sect is null or v_target_cc.sect is null then
      v_incomplete := true;
    elsif v_viewer_cc.sect <> v_target_cc.sect then
      return 'excluded_sect';
    end if;
  end if;

  if not v_target.discoverable then
    return 'not_discoverable';
  end if;

  if v_incomplete then
    return 'insufficient_information';
  end if;

  return 'eligible';
end
$$;

-- As in 20261024000100, without pairs outside the age gap.
create or replace function public.discover(
  p_viewer_candidate uuid,
  p_query            text default null,
  p_city             text default null,
  p_sect             text default null,
  p_sub_community    text default null,
  p_saved_only       boolean default false,
  p_limit            integer default 20,
  p_offset           integer default 0
)
returns table (
  id                uuid,
  public_code       text,
  full_name         text,
  age               integer,
  city              text,
  sub_community     text,
  sect              text,
  mosal_family      text,
  biodata           jsonb,
  verdict           public.eligibility_verdict,
  saved             boolean,
  interest_status   public.interest_status,
  photo_visibility  public.media_visibility,
  can_view_photos   boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.operates_candidate(p_viewer_candidate) then
    raise exception 'forbidden: you do not act for that candidate'
      using errcode = 'insufficient_privilege';
  end if;
  if not app.has_member_access() then
    raise exception 'forbidden: member access requires an approved candidate'
      using errcode = 'insufficient_privilege';
  end if;

  return query
  with scored as (
    select d.*, app.eligibility(p_viewer_candidate, d.id) as verdict
    from public.directory_profiles d
    where (p_city is null or d.city = p_city)
      and (p_sect is null or d.sect = p_sect)
      and (p_sub_community is null or d.sub_community = p_sub_community)
      and (
        p_query is null or btrim(p_query) = ''
        or d.full_name_search like '%' || app.normalize_name(p_query) || '%'
        or d.public_code ilike '%' || btrim(p_query) || '%'
      )
  )
  select
    s.id, s.public_code, s.full_name, s.age, s.city,
    s.sub_community, s.sect, s.mosal_family, s.biodata,
    s.verdict,
    sp.account_id is not null as saved,
    i.status as interest_status,
    s.photo_visibility,
    app.can_view_media_of(s.id, 'photo') as can_view_photos
  from scored s
  left join public.saved_profiles sp
         on sp.candidate_id = s.id and sp.account_id = app.acting_account_id()
  left join lateral (
    select it.status
    from public.interests it
    where it.pair_low = least(p_viewer_candidate, s.id)
      and it.pair_high = greatest(p_viewer_candidate, s.id)
    order by it.created_at desc
    limit 1
  ) i on true
  -- Definite exclusions disappear. `insufficient_information` does not: the
  -- member is told the rules could not be checked (spec §7).
  where s.verdict in ('eligible', 'insufficient_information')
    -- Also those with an interest from before the rule: they stay under Interests.
    and not app.outside_age_gap(p_viewer_candidate, s.id)
    and (not p_saved_only or sp.account_id is not null)
  order by s.updated_at desc
  limit greatest(1, least(coalesce(p_limit, 20), 50))
  offset greatest(0, coalesce(p_offset, 0));
end
$$;
