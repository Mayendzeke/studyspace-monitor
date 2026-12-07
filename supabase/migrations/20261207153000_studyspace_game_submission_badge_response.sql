-- Additive response wrapper for the existing secure game submission RPC.
-- Scoring and XP remain entirely inside submit_studyspace_game; this wrapper
-- only returns badges awarded by that same transaction.
begin;

create or replace function public.submit_studyspace_game_with_badges(
  p_session_id uuid,
  p_answer jsonb,
  p_duration_seconds integer
)
returns table (
  session_id uuid,
  score integer,
  max_score integer,
  xp_awarded integer,
  total_xp bigint,
  level integer,
  new_badges jsonb
)
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user uuid := (select auth.uid());
  v_started_at timestamptz := clock_timestamp();
  v_result record;
  v_new_badges jsonb := '[]'::jsonb;
begin
  if v_user is null then
    raise exception 'An authenticated learner session is required';
  end if;

  select * into v_result
  from public.submit_studyspace_game(
    p_session_id,
    p_answer,
    p_duration_seconds
  );

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'badge_key', b.badge_key,
        'name', d.display_name
      )
      order by b.awarded_at, b.badge_key
    ),
    '[]'::jsonb
  )
  into v_new_badges
  from public.student_badges b
  join public.student_badge_definitions d on d.badge_key = b.badge_key
  where b.learner_id = v_user
    and b.awarded_at >= v_started_at;

  return query select
    v_result.session_id,
    v_result.score,
    v_result.max_score,
    v_result.xp_awarded,
    v_result.total_xp,
    v_result.level,
    v_new_badges;
end;
$function$;

revoke all on function public.submit_studyspace_game_with_badges(uuid,jsonb,integer)
  from public, anon;
grant execute on function public.submit_studyspace_game_with_badges(uuid,jsonb,integer)
  to authenticated;

commit;
