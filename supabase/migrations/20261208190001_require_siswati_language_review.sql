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


-- Expose comprehension answer keys only to an authenticated admin with MFA.
CREATE OR REPLACE FUNCTION public.get_studyspace_book_question_answer_keys(p_book_id uuid)
RETURNS TABLE (
  question_id uuid,
  chapter_id uuid,
  chapter_number integer,
  sort_order integer,
  answer_key jsonb,
  accepted_answers jsonb,
  explanation text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
BEGIN
  IF NOT public.is_studyspace_admin() THEN
    RAISE EXCEPTION 'Administrator MFA is required to view comprehension answer keys.'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT q.id, q.chapter_id, c.chapter_number, q.sort_order,
         k.answer_key, k.accepted_answers, k.explanation
  FROM public.studyspace_book_chapter_questions q
  JOIN public.studyspace_book_chapters c ON c.id = q.chapter_id
  JOIN private.studyspace_book_question_answer_keys k ON k.question_id = q.id
  WHERE c.book_id = p_book_id
  ORDER BY c.chapter_number, q.sort_order;
END;
$$;

REVOKE ALL ON FUNCTION public.get_studyspace_book_question_answer_keys(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_studyspace_book_question_answer_keys(uuid) TO authenticated;
