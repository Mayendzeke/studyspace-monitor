-- Enforce one active practice generation job per learner across devices.
create unique index if not exists learner_practice_requests_one_processing_per_learner_idx
  on public.learner_practice_requests(learner_id)
  where status = 'processing';
