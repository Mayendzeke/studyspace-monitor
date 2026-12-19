do $migration$
declare
  v_function record;
  v_updated_definition text;
  v_updated_count integer := 0;
begin
  for v_function in
    select p.oid, n.nspname, p.proname, pg_get_functiondef(p.oid) as definition
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname in (
         'get_studyspace_game_catalog_with_availability',
         'start_studyspace_game'
       )
  loop
    v_updated_definition := regexp_replace(
      v_function.definition,
      '([a-z_][a-z0-9_]*)[[:space:]]+between[[:space:]]+([a-z_][a-z0-9_]*)\.min_age[[:space:]]+and[[:space:]]+\2\.max_age',
      '\1 >= \2.min_age',
      'gi'
    );

    if v_updated_definition = v_function.definition then
      raise exception 'No reviewed maximum-age predicate was found in public.%; refusing to change only part of the game eligibility path.', v_function.proname;
    end if;

    execute v_updated_definition;
    v_updated_count := v_updated_count + 1;
  end loop;

  if v_updated_count <> 2 then
    raise exception 'Expected to update exactly two game eligibility functions, but updated %.', v_updated_count;
  end if;
end;
$migration$;

comment on function public.get_studyspace_game_catalog_with_availability() is
  'Lists approved English verified games for active learners aged at least 9. The maximum age in the question metadata is not an adult-access cap.';
