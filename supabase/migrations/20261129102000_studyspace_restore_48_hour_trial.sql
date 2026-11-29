-- Restore the agreed 48-hour trial for all future learner activations.
-- These functions are the only account-activation paths that assign a free trial.
-- Existing profile.trial_expires_at values are not changed by this migration.
DO $migration$
DECLARE
  fn record;
  definition text;
  updated_count integer := 0;
BEGIN
  FOR fn IN
    SELECT p.oid, p.proname
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prokind = 'f'
      AND p.proname = ANY (ARRAY[
        'activate_studyspace_minor_learner',
        'approve_studyspace_guardian_link_consent',
        'complete_public_studyspace_enrolment',
        'complete_studyspace_enrolment',
        'redeem_studyspace_pin'
      ])
    ORDER BY p.proname
  LOOP
    definition := pg_catalog.pg_get_functiondef(fn.oid);

    IF position('interval ''168 hours''' IN definition) = 0 THEN
      RAISE EXCEPTION 'Expected a 168-hour trial interval in %; no function was changed for this entry', fn.proname;
    END IF;

    definition := replace(
      definition,
      'interval ''168 hours''',
      'interval ''48 hours'''
    );
    EXECUTE definition;
    updated_count := updated_count + 1;
  END LOOP;

  IF updated_count <> 5 THEN
    RAISE EXCEPTION 'Expected to restore five learner activation functions; updated %', updated_count;
  END IF;
END
$migration$;
