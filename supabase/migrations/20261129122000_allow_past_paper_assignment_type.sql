alter table public.exercise_assignments
  drop constraint if exists exercise_assignments_assignment_type_check;

alter table public.exercise_assignments
  add constraint exercise_assignments_assignment_type_check
  check (assignment_type = any (array['teacher_assignment'::text,'scheduled_assessment'::text,'practice'::text,'past_paper'::text]));
