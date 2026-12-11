
drop policy if exists learner_practice_requests_admin_read on public.learner_practice_requests;
create policy learner_practice_requests_admin_read
  on public.learner_practice_requests for select to authenticated
  using (
    (select is_studyspace_admin())
    and coalesce((select auth.jwt()->>'aal'), '') = 'aal2'
  );

