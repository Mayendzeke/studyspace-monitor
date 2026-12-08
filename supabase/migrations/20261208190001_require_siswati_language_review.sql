-- siSwati manuscripts must pass a recorded language review before editorial approval/publication.
CREATE OR REPLACE FUNCTION public.enforce_studyspace_book_language_review()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW.language = 'siSwati'
     AND NEW.status IN ('approved', 'published')
     AND (
       NEW.language_review_status <> 'approved'
       OR NULLIF(BTRIM(NEW.language_reviewer_name), '') IS NULL
       OR NEW.language_reviewed_at IS NULL
     ) THEN
    RAISE EXCEPTION 'siSwati manuscripts require a completed language review before approval or publication.'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS studyspace_books_language_review_required ON public.studyspace_books;
CREATE TRIGGER studyspace_books_language_review_required
BEFORE INSERT OR UPDATE OF language, status, language_review_status, language_reviewer_name, language_reviewed_at
ON public.studyspace_books
FOR EACH ROW
EXECUTE FUNCTION public.enforce_studyspace_book_language_review();
