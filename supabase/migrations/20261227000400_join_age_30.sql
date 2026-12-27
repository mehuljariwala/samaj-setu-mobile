-- ---------------------------------------------------------------------------
-- New registrations stop at 30, not 32 (the samaj, 2026-12-27).
--
-- As in 20261206000100 but for the number: a boy or girl may register from 18
-- up to and including their 30th birthday, by India's date. Older ones are
-- shown the samaj's WhatsApp group instead (components/app/age-notice.tsx).
--
-- Still only new registrations. Families already registered keep their access
-- whatever their age, and the admin's list of those past 32 (app.past_join_age,
-- 20261212000100) keeps its own line.
-- ---------------------------------------------------------------------------

create or replace function app.join_age_ok(p_dob date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_dob between ((now() at time zone 'Asia/Kolkata')::date - interval '30 years')::date
                   and ((now() at time zone 'Asia/Kolkata')::date - interval '18 years')::date
$$;

comment on function app.join_age_ok(date) is
  'Whether a new registration may use this birth date: 18 to the 30th birthday, by India''s date. See 20261227000400.';
comment on function app.past_join_age(date) is
  'Past the 32nd birthday by India''s date: on the admin''s list to move to the WhatsApp group. See 20261212000100.';
