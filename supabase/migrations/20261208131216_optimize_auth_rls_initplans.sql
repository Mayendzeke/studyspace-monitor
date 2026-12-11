-- Optimise request-scoped auth lookups in RLS policies.
-- Wrapping auth.uid()/auth.jwt() in scalar SELECTs lets Postgres evaluate them
-- once per statement instead of once per candidate row. Policy intent is unchanged.

ALTER POLICY learner_practice_requests_admin_read ON public.learner_practice_requests
USING (
  COALESCE(((SELECT auth.jwt()) ->> 'aal'), '') = 'aal2'
  AND EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
      AND p.account_status = 'active'
  )
);

ALTER POLICY main_user_roles_read ON public.main_user_roles
USING (
  user_id = (SELECT auth.uid())
  OR public.main_has_permission('roles.manage')
);

ALTER POLICY monitor_finance_entries_insert ON public.monitor_finance_entries
WITH CHECK (
  public.main_has_permission('finance.manage')
  AND created_by = (SELECT auth.uid())
  AND updated_by = (SELECT auth.uid())
  AND COALESCE(reference, '') !~~ 'momo:%'
  AND lower(btrim(category)) !~~ '%subscription%'
  AND (
    entry_type <> 'refund'
    OR (
      public.main_is_founder()
      AND length(btrim(COALESCE(description, ''))) >= 12
      AND COALESCE(reference, '') <> ''
    )
  )
);

ALTER POLICY monitor_finance_entries_update ON public.monitor_finance_entries
USING (
  public.main_has_permission('finance.manage')
  AND COALESCE(reference, '') !~~ 'momo:%'
  AND lower(btrim(category)) !~~ '%subscription%'
  AND (entry_type <> 'refund' OR public.main_is_founder())
)
WITH CHECK (
  public.main_has_permission('finance.manage')
  AND updated_by = (SELECT auth.uid())
  AND COALESCE(reference, '') !~~ 'momo:%'
  AND lower(btrim(category)) !~~ '%subscription%'
  AND (
    entry_type <> 'refund'
    OR (
      public.main_is_founder()
      AND length(btrim(COALESCE(description, ''))) >= 12
      AND COALESCE(reference, '') <> ''
    )
  )
);

ALTER POLICY student_assessment_activity_admin_read ON public.student_assessment_activity
USING (
  COALESCE(((SELECT auth.jwt()) ->> 'aal'), '') = 'aal2'
  AND EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
      AND p.account_status = 'active'
  )
);

ALTER POLICY "studyspace educators admin mfa create pending" ON public.studyspace_educator_reviewers
WITH CHECK (
  status = 'pending'
  AND verified_by IS NULL
  AND verified_at IS NULL
  AND created_by = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
      AND p.account_status = 'active'
      AND ((SELECT auth.jwt()) ->> 'aal') = 'aal2'
  )
);

ALTER POLICY "studyspace educators admin mfa read" ON public.studyspace_educator_reviewers
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
      AND p.account_status = 'active'
      AND ((SELECT auth.jwt()) ->> 'aal') = 'aal2'
  )
);

ALTER POLICY "studyspace content audit admin mfa read" ON public.studyspace_game_content_audit
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
      AND p.account_status = 'active'
      AND ((SELECT auth.jwt()) ->> 'aal') = 'aal2'
  )
);

ALTER POLICY "studyspace content reviews admin mfa read" ON public.studyspace_game_content_reviews
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
      AND p.account_status = 'active'
      AND ((SELECT auth.jwt()) ->> 'aal') = 'aal2'
  )
);

ALTER POLICY "studyspace content reviews verified reviewer scope" ON public.studyspace_game_content_reviews
WITH CHECK (
  recorded_by = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
      AND p.account_status = 'active'
      AND ((SELECT auth.jwt()) ->> 'aal') = 'aal2'
  )
  AND EXISTS (
    SELECT 1
    FROM public.studyspace_educator_reviewers r
    JOIN public.studyspace_game_questions q
      ON q.id = public.studyspace_game_content_reviews.question_id
    WHERE r.id = public.studyspace_game_content_reviews.reviewer_id
      AND r.status = 'verified'
      AND r.subjects @> ARRAY[public.studyspace_game_content_reviews.subject]
      AND q.subject = public.studyspace_game_content_reviews.subject
      AND q.min_age >= public.studyspace_game_content_reviews.minimum_age
      AND q.max_age <= public.studyspace_game_content_reviews.maximum_age
      AND public.studyspace_game_content_reviews.minimum_age >= r.minimum_age
      AND public.studyspace_game_content_reviews.maximum_age <= r.maximum_age
  )
);

ALTER POLICY "studyspace game questions admin mfa edit drafts" ON public.studyspace_game_questions
USING (
  approval_status = ANY (ARRAY['draft', 'in_review', 'changes_requested'])
  AND EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
      AND p.account_status = 'active'
      AND ((SELECT auth.jwt()) ->> 'aal') = 'aal2'
  )
)
WITH CHECK (
  approval_status = ANY (ARRAY['draft', 'in_review', 'changes_requested'])
  AND is_active = false
  AND needs_educator_review = true
  AND EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
      AND p.account_status = 'active'
      AND ((SELECT auth.jwt()) ->> 'aal') = 'aal2'
  )
);

ALTER POLICY "studyspace game questions admin mfa insert drafts" ON public.studyspace_game_questions
WITH CHECK (
  approval_status = 'draft'
  AND is_active = false
  AND needs_educator_review = true
  AND EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
      AND p.account_status = 'active'
      AND ((SELECT auth.jwt()) ->> 'aal') = 'aal2'
  )
);

ALTER POLICY "studyspace game questions admin mfa read" ON public.studyspace_game_questions
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
      AND p.account_status = 'active'
      AND ((SELECT auth.jwt()) ->> 'aal') = 'aal2'
  )
);
