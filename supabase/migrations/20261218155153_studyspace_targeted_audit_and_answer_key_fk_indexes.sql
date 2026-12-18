-- Targeted FK indexes for the book content/answer-key and Monitor audit paths.
-- These indexes support joins and parent-row updates/deletes without changing data or access rules.
create index if not exists studyspace_book_question_answer_keys_created_by_idx
  on private.studyspace_book_question_answer_keys(created_by);
create index if not exists studyspace_book_question_answer_keys_updated_by_idx
  on private.studyspace_book_question_answer_keys(updated_by);
create index if not exists studyspace_game_answer_keys_created_by_idx
  on private.studyspace_game_answer_keys(created_by);
create index if not exists monitor_finance_audit_actor_id_idx
  on public.monitor_finance_audit(actor_id);
create index if not exists monitor_hr_audit_actor_id_idx
  on public.monitor_hr_audit(actor_id);
create index if not exists monitor_operations_audit_actor_id_idx
  on public.monitor_operations_audit(actor_id);
create index if not exists studyspace_book_audit_actor_id_idx
  on public.studyspace_book_audit(actor_id);
create index if not exists studyspace_book_chapter_questions_updated_by_idx
  on public.studyspace_book_chapter_questions(updated_by);
create index if not exists studyspace_book_editorial_reviews_recorded_by_idx
  on public.studyspace_book_editorial_reviews(recorded_by);
create index if not exists studyspace_book_founder_attestations_recorded_by_idx
  on public.studyspace_book_founder_attestations(recorded_by);

-- Keep the exact Founder/admin + active-account + MFA assurance checks,
-- but evaluate request-scoped Auth functions once per statement.
alter policy "studyspace book editorial reviews founder mfa read"
  on public.studyspace_book_editorial_reviews
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
        and p.account_status = 'active'
        and ((select auth.jwt()) ->> 'aal') = 'aal2'
    )
  );

alter policy founder_read_book_attestations
  on public.studyspace_book_founder_attestations
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
        and p.account_status = 'active'
        and ((select auth.jwt()) ->> 'aal') = 'aal2'
    )
  );
