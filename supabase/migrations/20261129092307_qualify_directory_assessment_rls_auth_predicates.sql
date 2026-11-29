-- Keep the existing RLS authorization semantics while evaluating auth.uid()
-- once per statement instead of once per row.
drop policy if exists "Admins manage curriculum catalogue" on public.studyspace_curriculum_offerings;
create policy "Admins manage curriculum catalogue"
  on public.studyspace_curriculum_offerings
  for all to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );

drop policy if exists "Verified curriculum is readable" on public.studyspace_curriculum_offerings;
create policy "Verified curriculum is readable"
  on public.studyspace_curriculum_offerings
  for select to authenticated
  using (
    verification_status = 'verified'
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );

drop policy if exists "Admins manage examination library" on public.studyspace_exam_papers;
create policy "Admins manage examination library"
  on public.studyspace_exam_papers
  for all to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );

drop policy if exists "Learners read approved papers" on public.studyspace_exam_papers;
create policy "Learners read approved papers"
  on public.studyspace_exam_papers
  for select to authenticated
  using (
    verification_status = 'approved'
    and (
      visibility = 'all_learners'
      or (
        visibility = 'assigned_learners'
        and (select auth.uid()) = any (assigned_learner_ids)
      )
    )
  );

drop policy if exists "Admins manage institution directory" on public.studyspace_institutions;
create policy "Admins manage institution directory"
  on public.studyspace_institutions
  for all to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );

drop policy if exists "Verified institution directory is readable" on public.studyspace_institutions;
create policy "Verified institution directory is readable"
  on public.studyspace_institutions
  for select to authenticated
  using (
    verification_status = 'verified'
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );
