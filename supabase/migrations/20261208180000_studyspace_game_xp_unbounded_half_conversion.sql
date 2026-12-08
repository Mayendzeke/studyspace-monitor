-- The agreed rule is cumulative verified Game XP per learner, divided by two.
-- Raw Game XP equals the server-verified session score (question max_points).
-- No per-day cap or fixed per-session XP award is applied.
create or replace function public.submit_studyspace_game(
  p_session_id uuid,
  p_answer jsonb,
  p_duration_seconds integer
)
returns table (session_id uuid, score integer, max_score integer, xp_awarded integer, total_xp bigint, level integer)
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user uuid := (select auth.uid());
  v_session public.studyspace_game_sessions%rowtype;
  v_answer_key jsonb;
  v_correct boolean := false;
  v_raw_award integer := 0;
  v_credit_delta bigint := 0;
  v_raw_total bigint := 0;
  v_converted_total bigint := 0;
  v_total_xp bigint := 0;
  v_level integer := 1;
  v_local_date date := timezone('Africa/Mbabane', now())::date;
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  if p_session_id is null or p_answer is null
     or octet_length(p_answer::text) > 4096
     or p_duration_seconds is null or p_duration_seconds not between 1 and 3600 then
    raise exception 'The game answer or duration is invalid';
  end if;
  perform private.enforce_studyspace_gamification_rate_limit('game_submit', 20, 60);

  select s.*
    into v_session
  from public.studyspace_game_sessions s
  where s.id = p_session_id and s.learner_id = v_user
  for update;

  if not found then
    raise exception 'This game session is not available';
  end if;

  select k.answer_key into v_answer_key
  from private.studyspace_game_answer_keys k
  join public.studyspace_game_questions q on q.id = k.question_id
  where k.question_id = v_session.question_id
    and q.is_active and q.approval_status = 'approved';

  if v_session.status = 'completed' then
    select greatest(0, coalesce(sum(e.points), 0))::bigint into v_total_xp
    from public.student_xp_events e where e.learner_id = v_user;
    v_level := floor(sqrt(v_total_xp::numeric / 100))::integer + 1;
    return query select v_session.id, v_session.score, v_session.max_score,
      v_session.converted_xp_awarded, v_total_xp, v_level;
    return;
  end if;

  if v_session.status <> 'started' or v_session.expires_at <= clock_timestamp() then
    raise exception 'This game session has expired. Start a new round';
  end if;
  if v_answer_key is null then
    raise exception 'This question is no longer approved for scoring';
  end if;

  if v_session.game_key = 'the_rescue' and exists (
    select 1
    from regexp_split_to_table(lower(v_answer_key #>> '{}'), '') as letters(letter)
    where letters.letter <> ''
      and not (letters.letter = any(v_session.letter_guesses))
  ) then
    raise exception 'Finish the letter challenge before submitting';
  end if;

  v_correct := case
    when jsonb_typeof(v_answer_key) = 'array' then v_answer_key @> jsonb_build_array(p_answer)
    when jsonb_typeof(v_answer_key) = 'string' and jsonb_typeof(p_answer) = 'string'
      then lower(btrim(v_answer_key #>> '{}')) = lower(btrim(p_answer #>> '{}'))
    else v_answer_key = p_answer
  end;

  update public.studyspace_game_sessions
  set status = 'completed',
      score = case when v_correct then v_session.max_score else 0 end,
      duration_seconds = p_duration_seconds,
      submitted_at = clock_timestamp(),
      updated_at = clock_timestamp()
  where id = v_session.id;

  if v_correct then
    -- Raw Game XP is the verified score. The settlement function credits
    -- exactly half of each learner's cumulative raw Game XP, incrementally.
    v_raw_award := greatest(0, v_session.max_score);
    if v_raw_award > 0 then
      insert into public.studyspace_game_xp_raw_events (
        learner_id, session_id, raw_points, activity_date
      ) values (v_user, v_session.id, v_raw_award, v_local_date)
      on conflict (session_id) do nothing;

      select settled.raw_xp_total, settled.credited_xp_total, settled.credited_this_settlement
        into v_raw_total, v_converted_total, v_credit_delta
      from private.settle_studyspace_game_xp(v_user) settled;
    end if;
  end if;

  perform private.record_studyspace_daily_activity(v_user, v_local_date, 0, 0, 0, 0);
  perform private.evaluate_studyspace_badges(v_user);

  update public.studyspace_game_sessions
  set xp_awarded = v_raw_award,
      converted_xp_awarded = v_credit_delta::integer,
      updated_at = clock_timestamp()
  where id = v_session.id;

  insert into public.audit_events (actor_id, event_type, target_type, target_id, details)
  values (v_user, 'learner_game_completed', 'studyspace_game_session', v_session.id::text,
    jsonb_build_object(
      'game_key', v_session.game_key,
      'score', case when v_correct then v_session.max_score else 0 end,
      'raw_xp_awarded', v_raw_award,
      'converted_xp_awarded', v_credit_delta,
      'raw_xp_total', v_raw_total,
      'converted_xp_total', v_converted_total,
      'conversion_ratio', 0.5
    ));

  select greatest(0, coalesce(sum(e.points), 0))::bigint into v_total_xp
  from public.student_xp_events e where e.learner_id = v_user;
  v_level := floor(sqrt(v_total_xp::numeric / 100))::integer + 1;

  return query select v_session.id,
    case when v_correct then v_session.max_score else 0 end,
    v_session.max_score, v_credit_delta::integer, v_total_xp, v_level;
end;
$function$;

revoke all on function public.submit_studyspace_game(uuid, jsonb, integer) from public, anon;
grant execute on function public.submit_studyspace_game(uuid, jsonb, integer) to authenticated;

comment on column public.studyspace_game_sessions.xp_awarded is 'Raw verified game XP equal to the session score before cumulative per-learner 50 percent conversion.';
comment on column public.studyspace_game_sessions.converted_xp_awarded is 'XP credited to the canonical student ledger from this session after cumulative per-learner 50 percent settlement.';
