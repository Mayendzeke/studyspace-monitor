-- Restrict homework cron token storage to the server-side service role.
-- The private schema is not exposed through the public API, and client roles
-- receive no direct table privileges.
begin;

alter table private.studyspace_homework_cron_tokens
  enable row level security;

revoke all on table private.studyspace_homework_cron_tokens
  from public, anon, authenticated;

grant select, insert, update, delete
  on table private.studyspace_homework_cron_tokens
  to service_role;

drop policy if exists service_role_manage_homework_cron_tokens
  on private.studyspace_homework_cron_tokens;

create policy service_role_manage_homework_cron_tokens
  on private.studyspace_homework_cron_tokens
  for all
  to service_role
  using (true)
  with check (true);

commit;
