-- Additional indexes for Reading Library ownership and learner progress joins.
create index if not exists studyspace_book_founder_attestations_reviewer_id_idx
  on public.studyspace_book_founder_attestations(reviewer_id);
create index if not exists studyspace_book_progress_book_id_idx
  on public.studyspace_book_progress(book_id);
create index if not exists studyspace_book_versions_created_by_idx
  on public.studyspace_book_versions(created_by);
create index if not exists studyspace_books_created_by_idx
  on public.studyspace_books(created_by);
create index if not exists studyspace_books_reviewed_by_idx
  on public.studyspace_books(reviewed_by);
