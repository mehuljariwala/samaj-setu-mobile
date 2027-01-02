-- A reason of its own for a pair too far apart in age (20270102000200).
--
-- On its own because a new enum value cannot be used in the transaction that
-- adds it, and the next migration uses it.

alter type public.eligibility_verdict add value if not exists 'excluded_age_gap';
