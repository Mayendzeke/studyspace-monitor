-- Extend the existing learner-owned formative Lab attempt table for
-- syllabus-aware activity attempts. Existing practice rows remain valid.
-- The owner-manage RLS policy and MFA-verified administrator read policy
-- continue to apply unchanged; this migration does not touch official marks.

alter table public.lab_practice_attempts
  add column if not exists activity_id text,
  add column if not exists correct boolean,
  add column if not exists hints_used integer not null default 0,
  add column if not exists assessment_type text not null default 'personal_practice',
  add column if not exists assignment_id uuid;

alter table public.lab_practice_attempts
  drop constraint if exists lab_practice_attempts_hints_used_check,
  add constraint lab_practice_attempts_hints_used_check
    check (hints_used between 0 and 100),
  drop constraint if exists lab_practice_attempts_assessment_type_check,
  add constraint lab_practice_attempts_assessment_type_check
    check (assessment_type in ('personal_practice', 'assigned_practical'));

create index if not exists lab_practice_attempts_learner_activity_created_idx
  on public.lab_practice_attempts (learner_id, activity_id, created_at desc)
  where activity_id is not null;

comment on column public.lab_practice_attempts.activity_id is
  'Stable activity definition identifier; null for legacy generated-material practice.';
comment on column public.lab_practice_attempts.correct is
  'Nullable formative correctness; null means open-ended or not auto-marked.';
comment on column public.lab_practice_attempts.hints_used is
  'Number of progressive hints revealed during this formative attempt.';
comment on column public.lab_practice_attempts.assessment_type is
  'Formative Lab workflow classification; never an official school mark.';
comment on column public.lab_practice_attempts.assignment_id is
  'Optional teacher practical assignment reference; does not grant write access.';
