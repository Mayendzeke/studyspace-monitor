-- Expand teacher-assigned practicals and Monitor availability controls to
-- every Student Lab area. Existing rows and ownership/MFA policies are preserved.

alter table public.student_lab_work
  drop constraint if exists student_lab_work_lab_area_check,
  add constraint student_lab_work_lab_area_check
    check (lab_area in (
      'maths','physics','chemistry','biology','environment','geography',
      'business','accounting','computing','agriculture','engineering',
      'languages','hospitality','design'
    ));

alter table public.lab_assignments
  drop constraint if exists lab_assignments_lab_area_check,
  add constraint lab_assignments_lab_area_check
    check (lab_area in (
      'maths','physics','chemistry','biology','environment','geography',
      'business','accounting','computing','agriculture','engineering',
      'languages','hospitality','design'
    ));

alter table public.lab_controls
  drop constraint if exists lab_controls_lab_area_check,
  add constraint lab_controls_lab_area_check
    check (lab_area in (
      'maths','physics','chemistry','biology','environment','geography',
      'business','accounting','computing','agriculture','engineering',
      'languages','hospitality','design'
    ));

insert into public.lab_controls (lab_area, enabled, student_message)
values
  ('environment', true, ''),
  ('geography', true, ''),
  ('business', true, ''),
  ('accounting', true, ''),
  ('computing', true, ''),
  ('agriculture', true, ''),
  ('engineering', true, ''),
  ('languages', true, ''),
  ('hospitality', true, ''),
  ('design', true, '')
on conflict (lab_area) do nothing;

-- RLS policies are deliberately unchanged: learner ownership and MFA-verified
-- administrator access continue to govern the same rows.
