-- Expose only the signed-in learner's own leaderboard visibility setting.
begin;

create or replace function public.get_studyspace_leaderboard_visibility()
returns boolean
language plpgsql
security definer
set search_path = public, private, pg_temp
as $function$
declare
  v_user uuid := (select auth.uid());
  v_visible boolean;
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  perform private.enforce_studyspace_gamification_rate_limit('leaderboard_read', 10, 60);
  select pref.is_visible into v_visible
  from public.student_leaderboard_preferences pref
  where pref.learner_id = v_user;

  -- If a guardian withdraws the separate disclosure consent, clear the
  -- learner's previous opt-in on the next read. Re-consent requires a fresh opt-in.
  if coalesce(v_visible, false) and not private.studyspace_leaderboard_eligible(v_user) then
    update public.student_leaderboard_preferences
    set is_visible = false, updated_at = now()
    where learner_id = v_user;
    insert into public.audit_events (actor_id, event_type, target_type, target_id, details)
    values (v_user, 'learner_leaderboard_visibility_cleared_after_consent_change',
            'profile', v_user::text,
            jsonb_build_object('reason', 'separate guardian leaderboard consent is no longer valid'));
    return false;
  end if;

  return coalesce(v_visible, false);
end;
$function$;

revoke all on function public.get_studyspace_leaderboard_visibility() from public, anon;
grant execute on function public.get_studyspace_leaderboard_visibility() to authenticated;

commit;

-- Rollback:
-- drop function if exists public.get_studyspace_leaderboard_visibility();
