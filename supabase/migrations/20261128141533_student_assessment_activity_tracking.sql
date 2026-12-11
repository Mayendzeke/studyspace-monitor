
create table if not exists public.student_assessment_activity (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.profiles(id) on delete cascade,
  assignment_id uuid not null unique references public.exercise_assignments(id) on delete cascade,
  exercise_set_id uuid not null references public.exercise_sets(id) on delete cascade,
  status text not null default 'in_progress'
    check (status = any (array['in_progress'::text,'paused'::text,'submitted'::text])),
  total_questions integer not null default 0 check (total_questions >= 0),
  answered_count integer not null default 0 check (answered_count >= 0),
  started_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_assessment_activity_answer_count_check
    check (answered_count <= total_questions)
);

create index if not exists student_assessment_activity_learner_recent_idx
  on public.student_assessment_activity (learner_id, last_activity_at desc);
create index if not exists student_assessment_activity_status_recent_idx
  on public.student_assessment_activity (status, last_activity_at desc);

alter table public.student_assessment_activity enable row level security;

drop policy if exists student_assessment_activity_learner_read on public.student_assessment_activity;
create policy student_assessment_activity_learner_read
  on public.student_assessment_activity for select to authenticated
  using (learner_id = (select auth.uid()) and (select is_active_studyspace_learner()));

drop policy if exists student_assessment_activity_admin_read on public.student_assessment_activity;
create policy student_assessment_activity_admin_read
  on public.student_assessment_activity for select to authenticated
  using (
    (select is_studyspace_admin())
    and coalesce((select auth.jwt()->>'aal'), '') = 'aal2'
  );

drop policy if exists student_assessment_activity_learner_insert on public.student_assessment_activity;
create policy student_assessment_activity_learner_insert
  on public.student_assessment_activity for insert to authenticated
  with check (
    learner_id = (select auth.uid())
    and (select is_active_studyspace_learner())
    and exists (
      select 1 from public.exercise_assignments ea
      where ea.id = assignment_id
        and ea.learner_id = (select auth.uid())
        and ea.exercise_set_id = exercise_set_id
    )
  );

drop policy if exists student_assessment_activity_learner_update on public.student_assessment_activity;
create policy student_assessment_activity_learner_update
  on public.student_assessment_activity for update to authenticated
  using (learner_id = (select auth.uid()) and (select is_active_studyspace_learner()))
  with check (
    learner_id = (select auth.uid())
    and (select is_active_studyspace_learner())
    and exists (
      select 1 from public.exercise_assignments ea
      where ea.id = assignment_id
        and ea.learner_id = (select auth.uid())
        and ea.exercise_set_id = exercise_set_id
    )
  );

grant select, insert, update on public.student_assessment_activity to authenticated;

