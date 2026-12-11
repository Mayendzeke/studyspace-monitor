-- End-to-end SQL assertions run only against a disposable PostgreSQL service.
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('10000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','qa-learner-1@example.invalid','',now(),'{}'::jsonb,'{}'::jsonb,now(),now()),
  ('10000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','qa-learner-2@example.invalid','',now(),'{}'::jsonb,'{}'::jsonb,now(),now()),
  ('10000000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','qa-learner-3@example.invalid','',now(),'{}'::jsonb,'{}'::jsonb,now(),now()),
  ('10000000-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','qa-admin@example.invalid','',now(),'{}'::jsonb,'{}'::jsonb,now(),now())
on conflict (id) do nothing;

insert into public.profiles (
  id, role, account_status, preferred_name, full_name, institution, date_of_birth,
  terms_accepted_at, terms_version, subscription_tier, subscription_expires_at,
  trial_started_at, trial_expires_at
)
values
  ('10000000-0000-4000-8000-000000000001','learner','active','Lerato','Lerato M.','School A','2015-04-01',
   now(),'2026-11-24-v9',null,null,now()-interval '1 day',now()+interval '7 days'),
  ('10000000-0000-4000-8000-000000000002','learner','active','Sibusiso','Sibusiso N.','School B','2010-08-10',
   now(),'2026-11-24-v9',null,null,now()-interval '1 day',now()+interval '7 days'),
  ('10000000-0000-4000-8000-000000000003','learner','active','Nomsa','Nomsa D.','School C','2000-01-01',
   now(),'2026-11-24-v9',null,null,now()-interval '1 day',now()+interval '7 days'),
  ('10000000-0000-4000-8000-000000000004','admin','active','Study Space','Support Admin','Study Space','1980-01-01',
   now(),'2026-11-24-v9',null,null,now()-interval '1 day',now()+interval '7 days')
on conflict (id) do update set
  role=excluded.role, account_status=excluded.account_status, preferred_name=excluded.preferred_name,
  full_name=excluded.full_name, institution=excluded.institution, date_of_birth=excluded.date_of_birth,
  terms_accepted_at=excluded.terms_accepted_at, terms_version=excluded.terms_version,
  subscription_tier=excluded.subscription_tier, subscription_expires_at=excluded.subscription_expires_at,
  trial_started_at=excluded.trial_started_at, trial_expires_at=excluded.trial_expires_at;

set request.jwt.claim.sub = '10000000-0000-4000-8000-000000000004';
set request.jwt.claims = '{"aal":"aal2","sub":"10000000-0000-4000-8000-000000000004"}';

do $challenge_safety$
begin
  begin
    insert into public.studyspace_game_questions(game_key,challenge)
    values ('mental_math_sprint','{"prompt":"Safe prompt","nested":{"correct_answer":"must never reach learners"}}'::jsonb);
    raise exception 'Challenge accepted embedded correct-answer material';
  exception when check_violation then
    null;
  end;
end;
$challenge_safety$;

-- Disposable QA content enters through the educator approval path only.
insert into public.studyspace_game_questions (
  id, game_key, challenge, max_points, min_age, max_age, needs_educator_review,
  source_reference, subject, skill, difficulty, approval_status
) values
  ('30000000-0000-4000-8000-000000000001','mental_math_sprint',
   '{"answer_type":"number","prompt":"Calculate: 17 × 6 + 8","instruction":"Enter one number."}'::jsonb,
   100,9,120,true,'Disposable QA arithmetic','Mathematics','Multiplication and addition','developing','draft'),
  ('30000000-0000-4000-8000-000000000002','the_rescue',
   '{"answer_type":"letter_guess","hint":"A person who studies the past through objects and sites.","word_length":13,"instruction":"Reveal the word."}'::jsonb,
   100,12,120,true,'Disposable QA vocabulary','English','Vocabulary','advanced','draft'),
  ('30000000-0000-4000-8000-000000000003','target_24',
   '{"answer_type":"number","prompt":"Make 24 using the numbers 2, 3, 4 and 6."}'::jsonb,
   100,9,120,true,'Disposable QA arithmetic','Mathematics','Number operations','proficient','draft'),
  ('30000000-0000-4000-8000-000000000004','science_sorter',
   '{"answer_type":"choice","prompt":"Which state of matter has a fixed volume but no fixed shape?","options":["Solid","Liquid","Gas"]}'::jsonb,
   100,9,120,true,'Disposable QA science','General Science','States of matter','foundation','draft'),
  ('30000000-0000-4000-8000-000000000005','mental_math_sprint',
   '{"answer_type":"number","prompt":"Calculate: 15 × 4 + 7","instruction":"Enter one number."}'::jsonb,
   100,9,120,true,'Disposable QA arithmetic replay','Mathematics','Multiplication and addition','developing','draft');

insert into public.studyspace_educator_reviewers (
  id, full_name, email, affiliation, professional_title, subjects, age_ranges, minimum_age, maximum_age,
  status, verification_notes, verified_by, verified_at, created_by
) values (
  '40000000-0000-4000-8000-000000000001','QA Educator','qa-educator@example.invalid',
  'Study Space disposable test','Educator',array['Mathematics','English','General Science'],array['9-120'],9,120,
  'pending','Synthetic test reviewer', null,null,
  '10000000-0000-4000-8000-000000000004'
);

select public.verify_studyspace_educator_reviewer(
  '40000000-0000-4000-8000-000000000001',
  'Synthetic QA credential and affiliation evidence for disposable test only'
);
select public.save_studyspace_game_answer_key('30000000-0000-4000-8000-000000000001','110'::jsonb);
select public.save_studyspace_game_answer_key('30000000-0000-4000-8000-000000000002','"archaeologist"'::jsonb);
select public.save_studyspace_game_answer_key('30000000-0000-4000-8000-000000000003','24'::jsonb);
select public.save_studyspace_game_answer_key('30000000-0000-4000-8000-000000000004','"Liquid"'::jsonb);
select public.save_studyspace_game_answer_key('30000000-0000-4000-8000-000000000005','67'::jsonb);

-- The question must enter the review queue before the educator's review is recorded.
select public.submit_studyspace_game_question_for_review('30000000-0000-4000-8000-000000000001');
select public.submit_studyspace_game_question_for_review('30000000-0000-4000-8000-000000000002');
select public.submit_studyspace_game_question_for_review('30000000-0000-4000-8000-000000000003');
select public.submit_studyspace_game_question_for_review('30000000-0000-4000-8000-000000000004');
select public.submit_studyspace_game_question_for_review('30000000-0000-4000-8000-000000000005');

insert into public.studyspace_game_content_reviews (
  id, question_id, reviewer_id, reviewer_name_snapshot, subject, minimum_age, maximum_age,
  factual_accuracy, clarity_and_ambiguity, language_and_grammar, age_appropriateness,
  difficulty_fit, source_quality, accessibility, corrections, review_evidence_reference, recommendation, recorded_by
) values
  ('50000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',
   '40000000-0000-4000-8000-000000000001','QA Educator','Mathematics',9,120,
   'Correct','Clear','Clear','Suitable','Developing','Original QA','Readable','None','QA evidence record 2026-12-05','approve',
   '10000000-0000-4000-8000-000000000004'),
  ('50000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002',
   '40000000-0000-4000-8000-000000000001','QA Educator','English',12,120,
   'Correct','Clear','Clear','Suitable','Advanced','Original QA','Readable','None','QA evidence record 2026-12-05','approve',
   '10000000-0000-4000-8000-000000000004'),
  ('50000000-0000-4000-8000-000000000003','30000000-0000-4000-8000-000000000003',
   '40000000-0000-4000-8000-000000000001','QA Educator','Mathematics',9,120,
   'Correct','Clear','Clear','Suitable','Proficient','Original QA','Readable','Needs a clearer instruction','QA evidence record 2026-12-05','revise',
   '10000000-0000-4000-8000-000000000004'),
  ('50000000-0000-4000-8000-000000000004','30000000-0000-4000-8000-000000000004',
   '40000000-0000-4000-8000-000000000001','QA Educator','General Science',9,120,
   'Correct','Clear','Clear','Suitable','Foundation','Original QA','Readable','None','QA evidence record 2026-12-05','reject',
   '10000000-0000-4000-8000-000000000004'),
  ('50000000-0000-4000-8000-000000000005','30000000-0000-4000-8000-000000000005',
   '40000000-0000-4000-8000-000000000001','QA Educator','Mathematics',9,120,
   'Correct','Clear','Clear','Suitable','Developing','Original QA','Readable','None','QA evidence record 2026-12-05','approve',
   '10000000-0000-4000-8000-000000000004');

select public.approve_studyspace_game_question('30000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001');
select public.approve_studyspace_game_question('30000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000002');
select public.approve_studyspace_game_question('30000000-0000-4000-8000-000000000005','50000000-0000-4000-8000-000000000005');
select public.set_studyspace_game_question_review_outcome('30000000-0000-4000-8000-000000000003','changes_requested');
select public.set_studyspace_game_question_review_outcome('30000000-0000-4000-8000-000000000004','rejected');
select public.retire_studyspace_game_question('30000000-0000-4000-8000-000000000004');
do $answer_key_lifecycle$
begin
  if not exists (select 1 from private.studyspace_game_answer_keys where question_id='30000000-0000-4000-8000-000000000001')
     or not exists (select 1 from private.studyspace_game_answer_keys where question_id='30000000-0000-4000-8000-000000000002')
     or not exists (select 1 from private.studyspace_game_answer_keys where question_id='30000000-0000-4000-8000-000000000003')
     or not exists (select 1 from private.studyspace_game_answer_keys where question_id='30000000-0000-4000-8000-000000000005') then
    raise exception 'Approved and revision-requested content must retain its private key';
  end if;
  if exists (select 1 from private.studyspace_game_answer_keys where question_id='30000000-0000-4000-8000-000000000004') then
    raise exception 'Rejected or retired content must not retain its private answer key';
  end if;
end;
$answer_key_lifecycle$;
do $audit_check$
declare v_events integer;
begin
  select count(*) into v_events from public.studyspace_game_content_audit
  where action in ('reviewer_created','reviewer_verified','review_recorded','answer_key_saved','question_approved');
  if v_events < 8 then raise exception 'Expected complete educator workflow audit trail, found % events', v_events; end if;
end;
$audit_check$;

set request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
set request.jwt.claims = '{"aal":"aal1","sub":"10000000-0000-4000-8000-000000000001"}';

do $privileges$
begin
  if has_schema_privilege('authenticated','private','USAGE') or has_table_privilege('authenticated','private.studyspace_game_answer_keys','select')
     or has_table_privilege('service_role','private.studyspace_game_answer_keys','select') then
    raise exception 'Authenticated role has access to private answer storage';
  end if;
  if has_column_privilege('authenticated','public.studyspace_game_questions','approval_status','UPDATE')
     or has_column_privilege('authenticated','public.studyspace_game_questions','is_active','UPDATE')
     or has_column_privilege('authenticated','public.studyspace_game_questions','needs_educator_review','UPDATE') then
    raise exception 'Authenticated clients can directly publish or activate game content';
  end if;
  if has_column_privilege('authenticated','public.studyspace_educator_reviewers','status','UPDATE')
     or has_column_privilege('authenticated','public.studyspace_educator_reviewers','verified_by','UPDATE')
     or has_column_privilege('authenticated','public.studyspace_game_content_reviews','recommendation','UPDATE') then
    raise exception 'Authenticated clients can directly rewrite educator governance decisions';
  end if;
end;
$privileges$;

grant usage on schema auth to authenticated;

do $game_availability$
declare
  v_count integer;
  v_math boolean;
  v_rescue boolean;
  v_target boolean;
  v_local boolean;
begin
  select count(*) into v_count from public.get_studyspace_game_catalog_with_availability();
  if v_count <> 14 then
    raise exception 'Expected all 14 active game entries, received %', v_count;
  end if;
  select has_approved_content into v_math from public.get_studyspace_game_catalog_with_availability() where game_key='mental_math_sprint';
  select has_approved_content into v_rescue from public.get_studyspace_game_catalog_with_availability() where game_key='the_rescue';
  select has_approved_content into v_target from public.get_studyspace_game_catalog_with_availability() where game_key='target_24';
  select has_approved_content into v_local from public.get_studyspace_game_catalog_with_availability() where game_key='digital_charades';
  if v_math is distinct from true then raise exception 'Approved age-eligible content must be available'; end if;
  if v_rescue is distinct from false then raise exception 'Age-ineligible Rescue content must remain unavailable'; end if;
  if v_target is distinct from false then raise exception 'Revision-requested content must remain unavailable'; end if;
  if v_local is distinct from true then raise exception 'Local-only activities must remain available'; end if;
end;
$game_availability$;
grant execute on function auth.uid() to authenticated;

set request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';

do $$
declare
  v_started record;
  v_started_again record;
  v_fresh record;
  v_question_one uuid;
  v_question_two uuid;
  v_answer jsonb;
  v_result record;
  v_result_again record;
  v_question_age integer;
  v_word_session record;
  v_word text;
  v_letter text;
  v_guess record;
  v_count integer;
begin
  select count(*) into v_count from public.get_studyspace_game_catalog();
  if v_count <> 4 then raise exception 'Expected two approved scored and two local-only catalogue entries, got %', v_count; end if;

  select count(*) into v_count from public.studyspace_game_questions;
  if v_count <> 5 then raise exception 'Expected five disposable QA questions across approved, revise and retired states, got %', v_count; end if;

  if has_table_privilege('authenticated','public.studyspace_game_sessions','select')
     or has_table_privilege('authenticated','private.studyspace_game_answer_keys','select') then
    raise exception 'Browser role unexpectedly has direct game-table privileges';
  end if;

  if not (select relrowsecurity from pg_class where oid='public.studyspace_game_questions'::regclass)
     or not (select relrowsecurity from pg_class where oid='public.studyspace_game_sessions'::regclass) then
    raise exception 'Game tables must have row-level security enabled';
  end if;

  if position('uuid' in pg_get_function_result('public.get_studyspace_leaderboard()'::regprocedure)) > 0 then
    raise exception 'Leaderboard result must not expose UUID fields';
  end if;
  if position('answer_key' in pg_get_function_result('public.start_studyspace_game(text,uuid)'::regprocedure)) > 0 then
    raise exception 'Game start result must not expose answer keys';
  end if;

  select * into v_started
  from public.start_studyspace_game('mental_math_sprint','20000000-0000-4000-8000-000000000001');
  select * into v_started_again
  from public.start_studyspace_game('mental_math_sprint','20000000-0000-4000-8000-000000000001');
  if v_started.session_id <> v_started_again.session_id then
    raise exception 'Game start request idempotency failed';
  end if;
  select question_id into v_question_one from public.studyspace_game_sessions where id=v_started.session_id;
  select * into v_fresh from public.start_studyspace_game('mental_math_sprint','20000000-0000-4000-8000-000000000006');
  select question_id into v_question_two from public.studyspace_game_sessions where id=v_fresh.session_id;
  if v_question_one = v_question_two then
    raise exception 'A replay reused a question before the approved pool was exhausted';
  end if;
  if v_started.challenge ? 'answer_key' then
    raise exception 'Challenge response leaked an answer key';
  end if;

  select k.answer_key into v_answer
  from public.studyspace_game_sessions s
  join private.studyspace_game_answer_keys k on k.question_id=s.question_id
  where s.id=v_started.session_id;

  select * into v_result
  from public.submit_studyspace_game(v_started.session_id,v_answer,15);
  if v_result.score <> v_result.max_score or v_result.xp_awarded <> 10 then
    raise exception 'Correct game submission did not receive the expected server score/XP';
  end if;

  select * into v_result_again
  from public.submit_studyspace_game(v_started.session_id,v_answer,15);
  if v_result_again.xp_awarded <> v_result.xp_awarded then
    raise exception 'Game submission retry changed the awarded XP';
  end if;

  select count(*) into v_count from public.student_xp_events
  where learner_id=auth.uid() and event_key='game-session:'||v_started.session_id::text;
  if v_count <> 1 then raise exception 'XP ledger idempotency failed'; end if;

  select min(q.min_age) into v_question_age
  from public.studyspace_game_sessions s
  join public.studyspace_game_questions q on q.id=s.question_id
  where s.id=v_started.session_id;
  if v_question_age > 11 then raise exception 'Age-band filter selected a question above learner age'; end if;

  perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
  select * into v_word_session
  from public.start_studyspace_game('the_rescue','20000000-0000-4000-8000-000000000002');
  select lower(k.answer_key #>> '{}') into v_word
  from public.studyspace_game_sessions s
  join private.studyspace_game_answer_keys k on k.question_id=s.question_id
  where s.id=v_word_session.session_id;

  for v_letter in
    select distinct substring(v_word from n for 1)
    from generate_series(1,char_length(v_word)) as positions(n)
    order by 1
  loop
    select * into v_guess
    from public.guess_studyspace_game_letter(v_word_session.session_id,v_letter);
  end loop;
  if not v_guess.is_solved or replace(v_guess.masked_word,' ','') <> v_word then
    raise exception 'The Rescue did not reveal the word after all correct letters';
  end if;
  select * into v_result
  from public.submit_studyspace_game(v_word_session.session_id,to_jsonb(v_word),20);
  if v_result.score <= 0 then raise exception 'Solved Rescue round should have a positive score'; end if;

  perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);

  if not exists (select 1 from public.get_studyspace_my_badges() where badge_key='first_steps') then
    raise exception 'First Steps badge was not awarded from server XP';
  end if;

  if public.get_studyspace_leaderboard_visibility() then
    raise exception 'Leaderboard must be hidden by default';
  end if;
  -- Existing guardian consent is purpose-limited to account activation/peer safety.
  -- It must not authorise leaderboard disclosure without a separate decision.
  perform public.activate_studyspace_minor_learner_v2(
    auth.uid(), 'Guardian One', 'mother', '', '+26870000001', true,
    '2026-11-24-v9', '10000000-0000-4000-8000-000000000003', false, true
  );
  if not exists (
    select 1 from public.guardian_verifications gv
    where gv.learner_id = auth.uid()
      and gv.consent_given = true
      and gv.leaderboard_consent_given = true
      and gv.leaderboard_consent_recorded_at is not null
  ) then
    raise exception 'In-person guardian leaderboard consent was not recorded';
  end if;
  perform public.set_studyspace_leaderboard_visibility(true);
  if not public.get_studyspace_leaderboard_visibility() then
    raise exception 'Leaderboard visibility preference did not persist';
  end if;
  select count(*) into v_count from public.get_studyspace_leaderboard();
  if v_count <> 1 then raise exception 'Leaderboard did not return the opted-in learner'; end if;
end;
$$;


-- Verify RPC grants and table isolation as the real authenticated database role.
set role authenticated;
set request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
do $authrole$
declare
  v_started record;
  v_result record;
  v_denied boolean := false;
  v_count integer;
begin
  if has_table_privilege(current_user, 'public.studyspace_game_sessions', 'select') then
    raise exception 'Authenticated role has direct access to private game tables';
  end if;
  select * into v_started
  from public.start_studyspace_game('mental_math_sprint','20000000-0000-4000-8000-000000000099');
  if v_started.session_id is null then raise exception 'Authenticated game-start RPC did not return a session'; end if;
  select * into v_result
  from public.submit_studyspace_game(v_started.session_id, '"not-the-answer"'::jsonb, 5);
  if v_result.score <> 0 or v_result.xp_awarded <> 0 then
    raise exception 'An incorrect answer unexpectedly received score or XP';
  end if;
  select count(*) into v_count from public.studyspace_game_questions;
  if v_count <> 0 then raise exception 'Learner RLS exposed educator-only question content'; end if;
end;
$authrole$;
reset role;


-- Online guardian link submission stores its separate leaderboard choice atomically.
insert into public.guardian_verification_invites(learner_id,token_hash,expires_at)
values ('10000000-0000-4000-8000-000000000002', repeat('a',64), now()+interval '1 day');
select public.submit_studyspace_guardian_link_consent_v2(
  repeat('a',64), 'Guardian Two', 'father', '', '+26870000002', true,
  '2026-11-24-v9', false, false
);
update public.guardian_verifications
set approval_status='approved',
    verified_by='10000000-0000-4000-8000-000000000003',
    verified_at=now()
where learner_id='10000000-0000-4000-8000-000000000002';


-- A previously opted-in learner disappears from the leaderboard when their trial expires.
update public.profiles
set trial_expires_at = now() - interval '1 day'
where id = '10000000-0000-4000-8000-000000000001';
set request.jwt.claim.sub = '10000000-0000-4000-8000-000000000003';
select public.set_studyspace_leaderboard_visibility(true);
do $eligibility$
declare v_count integer;
begin
  select count(*) into v_count from public.get_studyspace_leaderboard();
  if v_count <> 1 then
    raise exception 'Expired learner remained visible on the leaderboard; expected only the opted-in adult';
  end if;
  if not exists (select 1 from public.get_studyspace_leaderboard() where display_name='Nomsa') then
    raise exception 'Eligible adult could not opt in without guardian consent';
  end if;
end;
$eligibility$;
update public.profiles
set trial_expires_at = now() + interval '7 days'
where id = '10000000-0000-4000-8000-000000000001';
set request.jwt.claim.sub = '10000000-0000-4000-8000-000000000002';


-- Only an active administrator may process a verified guardian withdrawal.
do $revoke_guard$
begin
  if not has_function_privilege('service_role', 'public.revoke_studyspace_guardian_leaderboard_consent_v2(uuid,uuid)', 'EXECUTE') then
    raise exception 'Service role cannot execute the guardian withdrawal RPC';
  end if;
  if has_function_privilege('authenticated', 'public.revoke_studyspace_guardian_leaderboard_consent_v2(uuid,uuid)', 'EXECUTE') then
    raise exception 'Authenticated learners must not execute the guardian withdrawal RPC directly';
  end if;
  begin
    perform public.revoke_studyspace_guardian_leaderboard_consent_v2(
      '10000000-0000-4000-8000-000000000001',
      '10000000-0000-4000-8000-000000000003'
    );
    raise exception 'A learner profile was allowed to withdraw guardian permission';
  exception when raise_exception then
    if sqlerrm not like 'Active StudySpace administrator access is required%' then raise; end if;
  end;
end;
$revoke_guard$;
select public.revoke_studyspace_guardian_leaderboard_consent_v2(
  '10000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000004'
);
do $withdrawal$
begin
  if exists (
    select 1 from public.guardian_verifications
    where learner_id='10000000-0000-4000-8000-000000000001'
      and leaderboard_consent_given = true
  ) then raise exception 'Guardian leaderboard permission was not revoked'; end if;
  if exists (
    select 1 from public.student_leaderboard_preferences
    where learner_id='10000000-0000-4000-8000-000000000001'
      and is_visible = true
  ) then raise exception 'Guardian withdrawal did not disable leaderboard visibility'; end if;
  if not exists (
    select 1 from public.audit_events
    where actor_id='10000000-0000-4000-8000-000000000004'
      and event_type='guardian_leaderboard_consent_withdrawn'
  ) then raise exception 'Guardian withdrawal was not audited'; end if;
end;
$withdrawal$;

-- Defensive read-time clearing also handles an authorised direct consent correction.
update public.guardian_verifications
set leaderboard_consent_given = true, leaderboard_consent_recorded_at = now()
where learner_id='10000000-0000-4000-8000-000000000001';
update public.student_leaderboard_preferences
set is_visible=true, updated_at=now()
where learner_id='10000000-0000-4000-8000-000000000001';
update public.guardian_verifications
set leaderboard_consent_given = false, leaderboard_consent_recorded_at = null
where learner_id='10000000-0000-4000-8000-000000000001';
set request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
do $withdrawal_fallback$
declare v_visible boolean; v_saved boolean;
begin
  v_visible := public.get_studyspace_leaderboard_visibility();
  if v_visible then raise exception 'Read-time consent revocation did not hide learner'; end if;
  select is_visible into v_saved from public.student_leaderboard_preferences where learner_id=auth.uid();
  if coalesce(v_saved,true) then raise exception 'Read-time consent revocation did not clear stored opt-in'; end if;
  if not exists (select 1 from public.audit_events where actor_id=auth.uid()
    and event_type='learner_leaderboard_visibility_cleared_after_consent_change') then
    raise exception 'Read-time consent revocation was not audited';
  end if;
end;
$withdrawal_fallback$;
set request.jwt.claim.sub = '10000000-0000-4000-8000-000000000002';

-- The daily game-XP cap is tested with a second learner at 90 existing game XP.
delete from public.student_xp_events where learner_id='10000000-0000-4000-8000-000000000002' and event_type in ('game_completed','game_guess');
insert into public.student_xp_events (learner_id,event_key,event_type,points,metadata)
values ('10000000-0000-4000-8000-000000000002','cap-seed:'||timezone('Africa/Mbabane',now())::date::text,
  'game_completed',90,jsonb_build_object('activity_date',timezone('Africa/Mbabane',now())::date));

set request.jwt.claim.sub = '10000000-0000-4000-8000-000000000002';

do $$
declare
  v_denied boolean := false;
begin
  begin
    perform public.set_studyspace_leaderboard_visibility(true);
  exception when raise_exception then
    if sqlerrm like 'Verified adult status or separate guardian leaderboard consent%' then
      v_denied := true;
    else
      raise;
    end if;
  end;
  if not v_denied then raise exception 'Minor without guardian consent joined the leaderboard'; end if;

  v_denied := false;
  begin
    perform * from public.get_studyspace_leaderboard();
  exception when raise_exception then
    if sqlerrm like 'Verified adult status or separate guardian leaderboard consent%' then
      v_denied := true;
    else
      raise;
    end if;
  end;
  if not v_denied then raise exception 'Minor without guardian consent viewed the leaderboard'; end if;
end;
$$;

do $$
declare
  v_started record;
  v_answer jsonb;
  v_result record;
begin
  select * into v_started from public.start_studyspace_game('mental_math_sprint','20000000-0000-4000-8000-000000000003');
  select k.answer_key into v_answer from public.studyspace_game_sessions s
    join private.studyspace_game_answer_keys k on k.question_id=s.question_id where s.id=v_started.session_id;
  select * into v_result from public.submit_studyspace_game(v_started.session_id,v_answer,10);
  raise notice 'XP cap diagnostic: game %, score %, max %, awarded %, todays_game_xp %', v_started.game_key, v_result.score, v_result.max_score, v_result.xp_awarded, (select coalesce(sum(points),0) from public.student_xp_events where learner_id='10000000-0000-4000-8000-000000000002' and event_type='game_completed' and metadata->>'activity_date'=timezone('Africa/Mbabane',now())::date::text);
  if v_result.xp_awarded <> 10 then raise exception 'Expected remaining daily game XP cap to award 10'; end if;

  select * into v_started from public.start_studyspace_game('mental_math_sprint','20000000-0000-4000-8000-000000000004');
  select k.answer_key into v_answer from public.studyspace_game_sessions s
    join private.studyspace_game_answer_keys k on k.question_id=s.question_id where s.id=v_started.session_id;
  select * into v_result from public.submit_studyspace_game(v_started.session_id,v_answer,10);
  if v_result.xp_awarded <> 0 then raise exception 'Daily game XP cap was exceeded'; end if;
end;
$$;

-- Six incorrect Rescue guesses must end the round and write an audit record.
do $$
declare
  v_started record;
  v_word text;
  v_letter text;
  v_guess record;
  v_misses integer := 0;
begin
  select * into v_started from public.start_studyspace_game('the_rescue','20000000-0000-4000-8000-000000000005');
  select lower(k.answer_key #>> '{}') into v_word from public.studyspace_game_sessions s
    join private.studyspace_game_answer_keys k on k.question_id=s.question_id where s.id=v_started.session_id;
  for v_letter in
    select candidate
    from unnest(array['z','x','q','j','k','v','w','y','f','b']) as candidates(candidate)
    where position(candidate in v_word)=0
    limit 6
  loop
    select * into v_guess from public.guess_studyspace_game_letter(v_started.session_id,v_letter);
    v_misses := v_misses + 1;
  end loop;
  if v_misses <> 6 or not v_guess.is_failed then
    raise exception 'The Rescue did not enforce its six-miss limit';
  end if;
  if not exists (select 1 from public.audit_events where target_id=v_started.session_id::text and event_type='learner_game_failed') then
    raise exception 'Failed Rescue attempt was not audited';
  end if;
end;
$$;

-- The progress RPC allows 30 reads per minute and rejects the next request.
set request.jwt.claim.sub = '10000000-0000-4000-8000-000000000003';
do $$
declare
  i integer;
  v_blocked boolean := false;
begin
  for i in 1..30 loop
    perform * from public.get_studyspace_gamification_summary();
  end loop;
  begin
    perform * from public.get_studyspace_gamification_summary();
  exception when raise_exception then
    if sqlerrm like 'Too many requests%' then v_blocked := true; else raise; end if;
  end;
  if not v_blocked then raise exception 'Progress RPC rate limit did not block request 31'; end if;
end;
$$;

select 'Gamification PostgreSQL smoke checks passed' as result;
