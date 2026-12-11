-- Adult and tertiary learners are part of Study Space's 9+ audience.
-- Narrow age ranges remain available per manuscript for child-specific content.
alter table public.studyspace_books
  alter column age_max set default 120;
