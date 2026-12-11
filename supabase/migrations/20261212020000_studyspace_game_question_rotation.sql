-- Prefer fresh approved questions for each learner/game before reusing any question.
-- This does not expose answer keys or change XP scoring. Reuse is allowed only after
-- the learner has exhausted the currently approved pool for that game.
create or replace function public.start_studyspace_game(
  p_game_key text,
  p_client_request_id uuid
)
returns table (session_id uuid, game_key text, challenge jsonb, expires_at timestamptz)
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user uuid := (select auth.uid());
  v_session_id uuid;
  v_question_id uuid;
  v_challenge jsonb;
  v_expires_at timestamptz;
  v_existing_game_key text;
  v_max_points integer;
  v_learner_age integer := 9;
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  if p_game_key is null or p_client_request_id is null then
    raise exception 'A valid game and request identifier are required';
  end if;
  perform private.enforce_studyspace_gamification_rate_limit('game_start', 20, 60);

  select s.id, s.game_key, q.id, q.challenge, s.expires_at
    into v_session_id, v_existing_game_key, v_question_id, v_challenge, v_expires_at
  from public.studyspace_game_sessions s
  join public.studyspace_game_questions q on q.id = s.question_id
  where s.learner_id = v_user and s.client_request_id = p_client_request_id
    and q.is_active and q.approval_status = 'approved';

  if found then
    if v_existing_game_key <> p_game_key then
      raise exception 'The request identifier is already assigned to another game';
    end if;
    return query select v_session_id, v_existing_game_key, v_challenge, v_expires_at;
    return;
  end if;

  select coalesce(extract(year from age(timezone('Africa/Mbabane', now())::date, p.date_of_birth))::integer, 9)
    into v_learner_age
  from public.profiles p
  where p.id = v_user and p.role = 'learner' and p.account_status = 'active';

  if not exists (
    select 1 from public.studyspace_game_catalog c
    where c.game_key = p_game_key and c.is_active and c.game_mode = 'scored'
  ) then
    raise exception 'This scored game is not available';
  end if;

  -- Serialize question selection per learner/game so two simultaneous starts
  -- cannot accidentally assign the same unused question.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user::text || ':game-question:' || p_game_key, 0)
  );

  select q.id, q.challenge, q.max_points
    into v_question_id, v_challenge, v_max_points
  from public.studyspace_game_questions q
  join private.studyspace_game_answer_keys k on k.question_id = q.id
  where q.game_key = p_game_key
    and q.is_active
    and q.content_language = 'English'
    and v_learner_age between q.min_age and q.max_age
    and not q.needs_educator_review
    and q.approval_status = 'approved'
  order by
    case when not exists (
      select 1
      from public.studyspace_game_sessions previous
      where previous.learner_id = v_user
        and previous.question_id = q.id
        and previous.status in ('started', 'completed')
    ) then 0 else 1 end,
    random()
  limit 1;

  if not found then
    raise exception 'No approved question is available for this game yet';
  end if;

  v_expires_at := clock_timestamp() + interval '7 days';
  insert into public.studyspace_game_sessions (
    learner_id, game_key, question_id, client_request_id, max_score, expires_at
  ) values (
    v_user, p_game_key, v_question_id, p_client_request_id, v_max_points, v_expires_at
  ) returning id into v_session_id;

  return query select v_session_id, p_game_key, v_challenge, v_expires_at;
end;
$function$;

revoke all on function public.start_studyspace_game(text, uuid) from public, anon;
grant execute on function public.start_studyspace_game(text, uuid) to authenticated;
