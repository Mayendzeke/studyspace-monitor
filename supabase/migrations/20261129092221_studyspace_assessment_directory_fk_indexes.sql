-- Add covering indexes for the remaining assessment and education-directory foreign keys.
-- These indexes are additive and do not change row-level access rules.
create index if not exists student_assessment_activity_exercise_set_id_idx
  on public.student_assessment_activity (exercise_set_id);

create index if not exists studyspace_curriculum_offerings_institution_id_idx
  on public.studyspace_curriculum_offerings (institution_id);

create index if not exists studyspace_curriculum_offerings_verified_by_idx
  on public.studyspace_curriculum_offerings (verified_by);

create index if not exists studyspace_exam_papers_created_by_idx
  on public.studyspace_exam_papers (created_by);

create index if not exists studyspace_exam_papers_institution_id_idx
  on public.studyspace_exam_papers (institution_id);

create index if not exists studyspace_exam_papers_reviewed_by_idx
  on public.studyspace_exam_papers (reviewed_by);
