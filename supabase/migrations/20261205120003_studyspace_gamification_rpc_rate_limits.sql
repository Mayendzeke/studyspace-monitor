-- Rate-limit existing learner progress reads and leaderboard preference changes.
-- Keep the existing gamification summary return contract and level formula unchanged.
begin;

create or replace function public.get_studyspace_gamification_summary()
returns table(
  total_xp bigint, level integer, level_title text, xp_into_level bigint,
  xp_for_next_level bigint, current_streak integer, longest_streak integer,
  active_days integer, study_minutes bigint, completed_assessments integer,
  flashcards_reviewed integer, referrals_qualified integer, last_activity_date date
)
language plpgsql
security definer
set search_path = public, private, pg_temp
as $function$
declare
  v_user uuid := (select auth.uid());
  v_xp bigint;
  v_level integer;
  v_last date;
  v_current integer := 0;
  v_longest integer := 0;
  v_day date;
  v_title text;
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active student account is required';
  end if;
  perform private.enforce_studyspace_gamification_rate_limit('progress_read', 30, 60);

  select greatest(0, coalesce(sum(e.points), 0))
    into v_xp
    from public.student_xp_events e
   where e.learner_id = v_user;

  v_level := floor(sqrt(v_xp::numeric / 100))::integer + 1;
  v_title := case
    when v_level < 3 then 'Explorer'
    when v_level < 5 then 'Apprentice'
    when v_level < 8 then 'Scholar'
    when v_level < 12 then 'Achiever'
    when v_level < 17 then 'Master'
    else 'Legend'
  end;

  select max(a.activity_date) into v_last
  from public.student_daily_activity a
  where a.learner_id = v_user;

  if v_last is not null and v_last >= timezone('Africa/Mbabane', now())::date - 1 then
    v_day := v_last;
    loop
      exit when not exists (
        select 1 from public.student_daily_activity a
        where a.learner_id = v_user and a.activity_date = v_day
      );
      v_current := v_current + 1;
      v_day := v_day - 1;
      exit when v_current >= 365;
    end loop;
  end if;

  with days as (
    select a.activity_date,
           a.activity_date - (row_number() over (order by a.activity_date))::integer as grp
    from public.student_daily_activity a
    where a.learner_id = v_user
  ),
  runs as (
    select count(*) as n from days group by grp
  )
  select coalesce(max(r.n), 0)::integer into v_longest from runs r;

  return query
  select
    v_xp,
    v_level,
    v_title,
    v_xp - (100 * (v_level - 1) * (v_level - 1))::bigint,
    (100 * (v_level * v_level - (v_level - 1) * (v_level - 1)))::bigint,
    v_current,
    v_longest,
    (select count(*)::integer from public.student_daily_activity a where a.learner_id = v_user),
    (select coalesce(sum(a.study_minutes), 0)::bigint from public.student_daily_activity a where a.learner_id = v_user),
    (select coalesce(sum(a.completed_assessments), 0)::integer from public.student_daily_activity a where a.learner_id = v_user),
    (select coalesce(sum(a.flashcards_reviewed), 0)::integer from public.student_daily_activity a where a.learner_id = v_user),
    (select count(*)::integer from public.student_referrals r where r.referrer_id = v_user and r.status = 'qualified'),
    v_last;
end;
$function$;

revoke all on function public.get_studyspace_gamification_summary() from public, anon;
grant execute on function public.get_studyspace_gamification_summary() to authenticated;

create or replace function public.set_studyspace_leaderboard_visibility(p_is_visible boolean)
returns boolean
language plpgsql
security definer
set search_path = public, private, pg_temp
as $function$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  if p_is_visible is null then
    raise exception 'Choose whether your leaderboard profile is visible';
  end if;
  perform private.enforce_studyspace_gamification_rate_limit('leaderboard_read', 10, 60);
  if p_is_visible and not private.studyspace_leaderboard_eligible(v_user) then
    raise exception 'Verified adult status or separate guardian leaderboard consent is required before joining the leaderboard';
  end if;

  insert into public.student_leaderboard_preferences (learner_id, is_visible)
  values (v_user, p_is_visible)
  on conflict (learner_id) do update
    set is_visible = excluded.is_visible, updated_at = now();

  insert into public.audit_events (actor_id, event_type, target_type, target_id, details)
  values (v_user, 'learner_leaderboard_visibility_changed', 'profile', v_user::text,
          jsonb_build_object('is_visible', p_is_visible));
  return p_is_visible;
end;
$function$;

revoke all on function public.set_studyspace_leaderboard_visibility(boolean) from public, anon;
grant execute on function public.set_studyspace_leaderboard_visibility(boolean) to authenticated;

commit;

-- Rollback: restore the previous function definitions from migration
-- 20261112203306_studyspace_fix_gamification_rpc_output_ambiguity.sql and
-- 20261205002700_studyspace_badges_and_leaderboard.sql.
