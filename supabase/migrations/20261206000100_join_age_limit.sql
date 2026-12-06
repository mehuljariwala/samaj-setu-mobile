-- ---------------------------------------------------------------------------
-- The samaj's age limit for new registrations (2026-12-06).
--
-- The samaj fixed 32 as the oldest age for the marriage bureau: a boy or girl
-- may register up to and including their 32nd birthday, and not a day after.
-- The youngest stays 18, which the screens already asked for but nothing on
-- the server checked when a registration started.
--
-- Only new registrations: families registered before this keep their access,
-- and their candidates stay in Discover whatever their age. So the rule sits
-- in start_registration, and in update_registration only when the birth date
-- itself changes; sign-in, Discover and approved families' edits are untouched.
--
-- The date is India's, not the server's UTC one, so a birthday turns at
-- midnight in Surat. The screens use the same rule (lib/candidate-details.ts).
-- ---------------------------------------------------------------------------

create or replace function app.join_age_ok(p_dob date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_dob between ((now() at time zone 'Asia/Kolkata')::date - interval '32 years')::date
                   and ((now() at time zone 'Asia/Kolkata')::date - interval '18 years')::date
$$;

comment on function app.join_age_ok(date) is
  'Whether a new registration may use this birth date: 18 to the 32nd birthday, by India''s date. See 20261206000100.';

-- As in 20261024000100, with the age check after the name check.
create or replace function public.start_registration(
  p_relationship   public.relationship,
  p_full_name      text,
  p_date_of_birth  date,
  p_gender         public.gender,
  p_father_name    text default null,
  p_mother_name    text default null,
  p_city           text default null,
  p_native_place   text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_account     uuid := app.acting_account_id();
  v_actor       uuid := app.current_account_id();
  v_candidate   uuid;
  v_application uuid;
  v_dup         record;
  v_duplicates  jsonb := '[]'::jsonb;
begin
  if v_account is null then
    raise exception 'unauthenticated: sign in first' using errcode = '42501';
  end if;
  if not app.account_is_active() then
    raise exception 'forbidden: this account is not active' using errcode = '42501';
  end if;
  if btrim(coalesce(p_full_name, '')) = '' then
    raise exception 'invalid: full_name is required' using errcode = 'P0001';
  end if;
  if p_date_of_birth is null or not app.join_age_ok(p_date_of_birth) then
    raise exception 'invalid: date_of_birth' using errcode = 'P0001';
  end if;

  insert into public.candidates (
    full_name, date_of_birth, gender, father_name, mother_name,
    city, native_place, identity_status, created_by_account_id
  )
  values (
    btrim(p_full_name), p_date_of_birth, p_gender,
    nullif(btrim(coalesce(p_father_name, '')), ''),
    nullif(btrim(coalesce(p_mother_name, '')), ''),
    nullif(btrim(coalesce(p_city, '')), ''),
    nullif(btrim(coalesce(p_native_place, '')), ''),
    'unverified', v_actor
  )
  returning id into v_candidate;

  insert into public.candidate_memberships
    (candidate_id, account_id, role, relationship, linked_by_account_id)
  values (
    v_candidate, v_account,
    (case when p_relationship = 'self' then 'candidate' else 'guardian' end)::public.membership_role,
    p_relationship, v_actor
  );

  insert into public.registration_applications
    (candidate_id, account_id, operator_relationship, status, review_target_hours)
  values (
    v_candidate, v_account, p_relationship, 'draft',
    (select review_target_hours from public.app_settings where id)
  )
  returning id into v_application;

  -- Spec §4: flag, never merge. These rows are admin-only; the operator is told
  -- how many were flagged and nothing about who they are.
  for v_dup in
    select * from app.find_duplicate_candidates(v_candidate, p_full_name, p_date_of_birth)
  loop
    insert into public.duplicate_candidates
      (application_id, candidate_id, matched_candidate_id, match_reasons, similarity)
    values (v_application, v_candidate, v_dup.matched_candidate_id, v_dup.reasons, v_dup.similarity)
    on conflict do nothing;
    v_duplicates := v_duplicates || jsonb_build_object('similarity', v_dup.similarity);
  end loop;

  return jsonb_build_object(
    'candidate_id', v_candidate,
    'application_id', v_application,
    'public_code', (select public_code from public.candidates where id = v_candidate),
    -- A count, not a list. Spec §4 forbids revealing anything about the
    -- existing record during this process.
    'possible_duplicates', jsonb_array_length(v_duplicates)
  );
end
$$;

-- As in 20260914001300, with the age check when the birth date changes.
create or replace function public.update_registration(
  p_application_id uuid,
  p_full_name      text default null,
  p_date_of_birth  date default null,
  p_gender         public.gender default null,
  p_father_name    text default null,
  p_mother_name    text default null,
  p_city           text default null,
  p_native_place   text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_app public.registration_applications;
begin
  select * into v_app from public.registration_applications where id = p_application_id for update;
  if v_app.id is null then
    raise exception 'not_found: no such application' using errcode = 'P0002';
  end if;
  perform app.require_operator(v_app.candidate_id);

  -- Spec §2: "Correction requested" is the only state besides draft in which
  -- the form reopens. A submitted application is evidence and must not move
  -- under the reviewer.
  if v_app.status not in ('draft', 'correction_requested') then
    raise exception 'conflict: this application is not open for editing (%)', v_app.status
      using errcode = 'P0001';
  end if;

  -- Only a changed birth date is held to the age rule, so a family whose
  -- application predates it can still fix anything else.
  if p_date_of_birth is not null
     and p_date_of_birth is distinct from (select date_of_birth from public.candidates where id = v_app.candidate_id)
     and not app.join_age_ok(p_date_of_birth) then
    raise exception 'invalid: date_of_birth' using errcode = 'P0001';
  end if;

  update public.candidates c
     set full_name     = coalesce(nullif(btrim(coalesce(p_full_name, '')), ''), c.full_name),
         date_of_birth = coalesce(p_date_of_birth, c.date_of_birth),
         gender        = coalesce(p_gender, c.gender),
         father_name   = coalesce(nullif(btrim(coalesce(p_father_name, '')), ''), c.father_name),
         mother_name   = coalesce(nullif(btrim(coalesce(p_mother_name, '')), ''), c.mother_name),
         city          = coalesce(nullif(btrim(coalesce(p_city, '')), ''), c.city),
         native_place  = coalesce(nullif(btrim(coalesce(p_native_place, '')), ''), c.native_place)
   where c.id = v_app.candidate_id;
end
$$;
