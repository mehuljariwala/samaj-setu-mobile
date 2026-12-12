-- A message from the samaj to every family (20261212000300).
--
-- On its own because a new enum value cannot be used in the transaction that
-- adds it, and the next migration uses it.

alter type public.notification_kind add value if not exists 'announcement';
