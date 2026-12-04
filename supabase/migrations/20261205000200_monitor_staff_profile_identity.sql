-- Distinguish department staff from learner and Founder/admin identities.
-- Existing admin policies remain Founder-only; staff are granted access solely through Monitor RBAC.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role = any (array['admin'::text,'learner'::text,'staff'::text]));
