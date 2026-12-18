-- Keep the existing Founder and AAL2 checks while making auth.jwt() a
-- statement-scoped initPlan recognised by the Supabase database linter.
alter policy studyspace_monitor_documents_founder_read
  on public.studyspace_monitor_documents
  using (
    coalesce(((select auth.jwt()) ->> 'aal'), '') = 'aal2'
    and (select public.main_is_founder())
  );
