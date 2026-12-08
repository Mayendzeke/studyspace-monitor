ALTER TABLE public.studyspace_books
  ADD COLUMN IF NOT EXISTS collection_type text NOT NULL DEFAULT 'short_novel';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.studyspace_books'::regclass
      AND conname = 'studyspace_books_collection_type_check'
  ) THEN
    ALTER TABLE public.studyspace_books
      ADD CONSTRAINT studyspace_books_collection_type_check
      CHECK (collection_type IN ('long_novel', 'short_novel', 'children_story'));
  END IF;
END;
$$;

UPDATE public.studyspace_books
SET collection_type = CASE
  WHEN reading_length = 'long' THEN 'long_novel'
  WHEN education_level = 'Primary' AND age_max <= 12 THEN 'children_story'
  ELSE 'short_novel'
END;
