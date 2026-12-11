create or replace function public.get_studyspace_book_questions_admin(p_chapter_id uuid)
returns table (
  id uuid,
  chapter_id uuid,
  question_type text,
  prompt text,
  options jsonb,
  language text,
  skill text,
  difficulty text,
  sort_order integer,
  status text,
  answer_key jsonb,
  accepted_answers jsonb,
  explanation text
)
language plpgsql
security definer
set search_path = pg_catalog
as $function$
begin
  if auth.uid() is null or not public.is_studyspace_admin() then
    raise exception 'An MFA-verified Study Space administrator is required';
  end if;
  if p_chapter_id is null then raise exception 'Choose a chapter first'; end if;

  return query
  select q.id,q.chapter_id,q.question_type,q.prompt,q.options,q.language,q.skill,q.difficulty,
    q.sort_order,q.status,k.answer_key,k.accepted_answers,k.explanation
  from public.studyspace_book_chapter_questions q
  left join private.studyspace_book_question_answer_keys k on k.question_id=q.id
  where q.chapter_id=p_chapter_id
  order by q.sort_order,q.created_at;
end;
$function$;

revoke all on function public.get_studyspace_book_questions_admin(uuid) from public, anon;
grant execute on function public.get_studyspace_book_questions_admin(uuid) to authenticated;
comment on function public.get_studyspace_book_questions_admin(uuid) is 'MFA-verified Monitor-only view of chapter questions and their private answer keys.';
