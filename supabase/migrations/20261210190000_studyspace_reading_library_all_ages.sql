-- Let active learners browse every published title in the Reading Room.
-- Age and education metadata remain available for optional student-side filters,
-- but they are no longer database visibility gates.
drop policy if exists studyspace_books_learner_read_published on public.studyspace_books;
create policy studyspace_books_learner_read_published
on public.studyspace_books
for select
to authenticated
using (
  status = 'published'
  and (select public.is_active_studyspace_learner())
);

drop policy if exists studyspace_book_chapters_learner_read_published on public.studyspace_book_chapters;
create policy studyspace_book_chapters_learner_read_published
on public.studyspace_book_chapters
for select
to authenticated
using (
  (select public.is_active_studyspace_learner())
  and exists (
    select 1
    from public.studyspace_books b
    where b.id = studyspace_book_chapters.book_id
      and b.status = 'published'
  )
);

drop policy if exists studyspace_book_questions_active_learner_read on public.studyspace_book_chapter_questions;
create policy studyspace_book_questions_active_learner_read
on public.studyspace_book_chapter_questions
for select
to authenticated
using (
  status = 'published'
  and (select public.is_active_studyspace_learner())
  and exists (
    select 1
    from public.studyspace_book_chapters c
    join public.studyspace_books b on b.id = c.book_id
    where c.id = studyspace_book_chapter_questions.chapter_id
      and b.status = 'published'
  )
);
