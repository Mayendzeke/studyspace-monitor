alter table public.studyspace_exam_papers
  add column if not exists assigned_learner_ids uuid[] not null default '{}'::uuid[];

drop policy if exists "Learners read approved papers" on public.studyspace_exam_papers;
create policy "Learners read approved papers" on public.studyspace_exam_papers for select to authenticated using (
  verification_status='approved' and (
    visibility='all_learners' or
    (visibility='assigned_learners' and auth.uid()=any(assigned_learner_ids))
  )
);
drop policy if exists "Learners read approved exam paper files" on storage.objects;
create policy "Learners read approved exam paper files" on storage.objects for select to authenticated using (
 bucket_id='studyspace-exam-papers' and exists(
   select 1 from public.studyspace_exam_papers ep
   where ep.paper_storage_path=name and ep.verification_status='approved'
   and (ep.visibility='all_learners' or (ep.visibility='assigned_learners' and auth.uid()=any(ep.assigned_learner_ids)))
 )
);

