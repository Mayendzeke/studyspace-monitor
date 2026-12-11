
drop policy if exists student_assessment_activity_learner_insert on public.student_assessment_activity;
create policy student_assessment_activity_learner_insert
  on public.student_assessment_activity for insert to authenticated
  with check (
    learner_id = (select auth.uid())
    and (select is_active_studyspace_learner())
    and exists (
      select 1 from public.exercise_assignments ea
      where ea.id = student_assessment_activity.assignment_id
        and ea.learner_id = (select auth.uid())
        and ea.exercise_set_id = student_assessment_activity.exercise_set_id
    )
  );

drop policy if exists student_assessment_activity_learner_update on public.student_assessment_activity;
create policy student_assessment_activity_learner_update
  on public.student_assessment_activity for update to authenticated
  using (
    learner_id = (select auth.uid())
    and (select is_active_studyspace_learner())
  )
  with check (
    learner_id = (select auth.uid())
    and (select is_active_studyspace_learner())
    and exists (
      select 1 from public.exercise_assignments ea
      where ea.id = student_assessment_activity.assignment_id
        and ea.learner_id = (select auth.uid())
        and ea.exercise_set_id = student_assessment_activity.exercise_set_id
    )
  );

