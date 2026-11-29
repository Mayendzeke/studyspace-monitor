-- Preserve the active-admin plus AAL2 gate while expressing it with
-- statement-cached auth calls rather than a per-row SECURITY DEFINER helper call.
drop policy if exists learner_practice_requests_admin_read on public.learner_practice_requests;
create policy learner_practice_requests_admin_read
  on public.learner_practice_requests
  for select to authenticated
  using (
    coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
        and p.account_status = 'active'
    )
  );

drop policy if exists student_assessment_activity_admin_read on public.student_assessment_activity;
create policy student_assessment_activity_admin_read
  on public.student_assessment_activity
  for select to authenticated
  using (
    coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
        and p.account_status = 'active'
    )
  );
