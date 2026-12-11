create or replace function public.get_studyspace_game_catalog_with_availability()
returns table (
  game_key text,
  title text,
  description text,
  game_mode text,
  content_language text,
  has_approved_content boolean
)
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_user uuid := (select auth.uid());
  v_learner_age integer := 9;
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;

  select coalesce(extract(year from age(timezone('Africa/Mbabane', now())::date, p.date_of_birth))::integer, 9)
    into v_learner_age
  from public.profiles p
  where p.id = v_user and p.role = 'learner' and p.account_status = 'active';

  return query
  select
    c.game_key,
    c.title,
    c.description,
    c.game_mode,
    c.content_language,
    case
      when c.game_mode = 'local_only' then true
      else exists (
        select 1
        from public.studyspace_game_questions q
        join private.studyspace_game_answer_keys k on k.question_id = q.id
        where q.game_key = c.game_key
          and q.is_active
          and q.content_language = 'English'
          and v_learner_age between q.min_age and q.max_age
          and not q.needs_educator_review
          and q.approval_status = 'approved'
      )
    end as has_approved_content
  from public.studyspace_game_catalog c
  where c.is_active
  order by case when c.game_mode = 'scored' then 0 else 1 end, c.title;
end;
$function$;

revoke all on function public.get_studyspace_game_catalog_with_availability() from public, anon;
grant execute on function public.get_studyspace_game_catalog_with_availability() to authenticated;

