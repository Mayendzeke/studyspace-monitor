-- Learners may read chapters for explicitly catalogue-visible preview manuscripts.
-- Hidden drafts remain inaccessible; publication and educator approval states are unchanged.
drop policy if exists studyspace_book_chapters_learner_read_published
  on public.studyspace_book_chapters;

create policy studyspace_book_chapters_learner_read_catalog
  on public.studyspace_book_chapters
  for select
  to authenticated
  using (
    (select public.is_active_studyspace_learner())
    and exists (
      select 1
      from public.studyspace_books b
      where b.id = studyspace_book_chapters.book_id
        and (b.status = 'published' or b.catalog_visible = true)
    )
  );
