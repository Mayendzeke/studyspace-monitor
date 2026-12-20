-- Prevent a source-mismatched EMIS row from being included through direct RPC calls.
-- The candidate remains reviewable and may be explicitly excluded with an MFA-protected reason.
create or replace function public.review_studyspace_emis_candidates_batch(
  p_source_row_ids text[],
  p_include boolean,
  p_review_note text
)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_updated integer := 0;
  v_expected integer := coalesce(cardinality(p_source_row_ids), 0);
begin
  if not public.is_studyspace_admin() then
    raise exception 'An active administrator with MFA is required to review the EMIS directory.' using errcode = '42501';
  end if;

  if p_source_row_ids is null or v_expected < 1 or v_expected > 1006
     or array_position(p_source_row_ids, null) is not null then
    raise exception 'Select between 1 and 1,006 valid EMIS source rows.' using errcode = '22023';
  end if;

  if coalesce(char_length(trim(p_review_note)), 0) < 5 then
    raise exception 'Enter a short reason for this group decision.' using errcode = '22023';
  end if;

  if p_include is true and exists (
    select 1
      from public.studyspace_institutions
     where country = 'Eswatini'
       and metadata->>'dataset' = 'emis_school_directory_candidates'
       and metadata->>'source_row_id' = any(p_source_row_ids)
       and verification_status = 'needs_review'
       and metadata->>'source_reconciliation_status' = 'not_found_in_ministry_pdf'
  ) then
    raise exception 'A source-mismatched candidate cannot be included until it is independently confirmed against an authoritative register. The candidate was not changed.' using errcode = '22023';
  end if;

  update public.studyspace_institutions
     set metadata = coalesce(metadata, '{}'::jsonb) ||
       jsonb_build_object(
         'include_in_993_register', p_include,
         'review_note', trim(p_review_note),
         'batch_reviewed_at', now(),
         'batch_reviewed_by', auth.uid()
       )
   where country = 'Eswatini'
     and metadata->>'dataset' = 'emis_school_directory_candidates'
     and metadata->>'source_row_id' = any(p_source_row_ids)
     and verification_status = 'needs_review';

  get diagnostics v_updated = row_count;

  if v_updated <> v_expected then
    raise exception 'Only % of % selected EMIS source rows were updated. No batch decision was saved.', v_updated, v_expected using errcode = '40001';
  end if;

  return v_updated;
end;
$function$;

revoke all on function public.review_studyspace_emis_candidates_batch(text[], boolean, text) from public, anon;
grant execute on function public.review_studyspace_emis_candidates_batch(text[], boolean, text) to authenticated;

create or replace function public.finalize_studyspace_emis_national_register()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_total integer := 0;
  v_unique_rows integer := 0;
  v_accepted integer := 0;
  v_excluded integer := 0;
  v_unreviewed integer := 0;
  v_primary integer := 0;
  v_high integer := 0;
  v_other_accepted integer := 0;
  v_unresolved_source_mismatches integer := 0;
begin
  if not public.is_studyspace_admin() then
    raise exception 'An active administrator with MFA is required to finalise the EMIS directory.' using errcode = '42501';
  end if;

  select
    count(*)::integer,
    count(distinct metadata->>'source_row_id')::integer,
    count(*) filter (where metadata->>'include_in_993_register' = 'true')::integer,
    count(*) filter (where metadata->>'include_in_993_register' = 'false')::integer,
    count(*) filter (where metadata->>'include_in_993_register' is null)::integer,
    count(*) filter (where metadata->>'include_in_993_register' = 'true' and institution_type = 'primary_school')::integer,
    count(*) filter (where metadata->>'include_in_993_register' = 'true' and institution_type = 'secondary_school')::integer,
    count(*) filter (where metadata->>'include_in_993_register' = 'true' and institution_type not in ('primary_school','secondary_school'))::integer,
    count(*) filter (
      where metadata->>'source_reconciliation_status' = 'not_found_in_ministry_pdf'
        and metadata->>'include_in_993_register' is distinct from 'false'
    )::integer
  into v_total, v_unique_rows, v_accepted, v_excluded, v_unreviewed, v_primary, v_high, v_other_accepted, v_unresolved_source_mismatches
  from public.studyspace_institutions
  where country = 'Eswatini'
    and metadata->>'dataset' = 'emis_school_directory_candidates';

  if v_total <> 1006 or v_unique_rows <> 1006 then
    raise exception 'The source register must contain 1,006 unique EMIS candidates. Current total: %, unique source rows: %. No institutions were changed.', v_total, v_unique_rows using errcode = '22023';
  end if;

  if v_unresolved_source_mismatches > 0 then
    raise exception 'There are % source-mismatched candidates without an explicit exclusion decision. Verify them against an authoritative register or exclude them with a reason before finalisation. No institutions were changed.', v_unresolved_source_mismatches using errcode = '22023';
  end if;

  if v_unreviewed <> 0 then
    raise exception 'Every source row needs an explicit yes or no decision. % rows are still unreviewed. No institutions were changed.', v_unreviewed using errcode = '22023';
  end if;

  if v_accepted <> 993 or v_excluded <> 13 or v_primary <> 670 or v_high <> 323 or v_other_accepted <> 0 then
    raise exception 'Reconciliation mismatch: accepted %, excluded %, primary %, high/secondary %, other accepted %. Required: 993 accepted, 13 excluded, 670 primary and 323 high/secondary. No institutions were changed.',
      v_accepted, v_excluded, v_primary, v_high, v_other_accepted using errcode = '22023';
  end if;

  update public.studyspace_institutions
     set verification_status = 'verified',
         registration_status = 'School name and level included in the 2023/2024 EMIS national register; current operating status has not been independently confirmed.',
         notes = concat_ws(E'\\n', nullif(notes, ''), 'Accepted into the 993-row register after administrator reconciliation. This verifies the source-list entry and level only, not the school''s current operating status.'),
         metadata = coalesce(metadata, '{}'::jsonb) ||
           jsonb_build_object(
             'dataset', 'emis_school_directory',
             'accepted_in_993_register', true,
             'active_status_individually_confirmed', false,
             'accepted_at', now(),
             'accepted_by', auth.uid()
           )
   where country = 'Eswatini'
     and metadata->>'dataset' = 'emis_school_directory_candidates'
     and metadata->>'include_in_993_register' = 'true';

  update public.studyspace_institutions
     set verification_status = 'needs_review',
         registration_status = 'Source candidate excluded from the accepted 993-row register after administrator reconciliation; current operating status remains unconfirmed.',
         notes = concat_ws(E'\\n', nullif(notes, ''), 'Preserved as an excluded source candidate after administrator reconciliation; no record was deleted.'),
         metadata = coalesce(metadata, '{}'::jsonb) ||
           jsonb_build_object(
             'accepted_in_993_register', false,
             'active_status_individually_confirmed', false,
             'reviewed_at', now(),
             'reviewed_by', auth.uid()
           )
   where country = 'Eswatini'
     and metadata->>'dataset' = 'emis_school_directory_candidates'
     and metadata->>'include_in_993_register' = 'false';

  return jsonb_build_object(
    'total_source_rows', v_total,
    'accepted', v_accepted,
    'primary', v_primary,
    'high_secondary', v_high,
    'excluded_preserved', v_excluded,
    'source_mismatches_excluded', v_unresolved_source_mismatches,
    'active_status_confirmed', false
  );
end;
$function$;

revoke all on function public.finalize_studyspace_emis_national_register() from public, anon;
grant execute on function public.finalize_studyspace_emis_national_register() to authenticated;

comment on function public.review_studyspace_emis_candidates_batch(text[], boolean, text) is
  'Allows an MFA-verified active Study Space administrator to apply an explicit include or exclude decision to a filtered batch of EMIS source candidates. A candidate flagged as missing from the official Ministry PDF cannot be included without separate authoritative confirmation. It never verifies or publishes candidates.';
comment on function public.finalize_studyspace_emis_national_register() is
  'Atomically validates the full 1,006-row EMIS source list, requires explicit resolution of any source-mismatch flags, and finalises only the exact 993-row accepted set (670 primary and 323 high/secondary), preserving excluded candidates for audit.';
