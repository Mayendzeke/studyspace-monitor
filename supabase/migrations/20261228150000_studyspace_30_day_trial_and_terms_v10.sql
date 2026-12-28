-- Introduce a 30-consecutive-day (720-hour) learner trial for future activations.
-- New registrations use Terms v10. Existing learners who accepted v8/v9 remain valid,
-- and any expiry timestamp already stored on a learner profile is deliberately preserved.
--
-- The trial clock starts only when an account becomes active. Minor accounts remain
-- pending and have no trial timestamps until the guardian approval function runs.

DO $migration$
DECLARE
  fn record;
  definition text;
  updated_definition text;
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
        'redeem_studyspace_pin',
        'is_active_studyspace_learner',
        'submit_studyspace_guardian_link_consent',
        'accept_studyspace_terms'
      ])
    ORDER BY p.proname
  LOOP
    definition := pg_catalog.pg_get_functiondef(fn.oid);
    updated_definition := definition;

    CASE fn.proname
      WHEN 'activate_studyspace_minor_learner' THEN
        IF position('interval ''168 hours''' IN definition) = 0
          OR position('p_terms_version is distinct from ''2026-11-24-v9''' IN definition) = 0 THEN
          RAISE EXCEPTION 'Unexpected activation function definition for %', fn.proname;
        END IF;
        updated_definition := replace(
          updated_definition,
          'p_terms_version is distinct from ''2026-11-24-v9''',
          'p_terms_version is null or p_terms_version not in (''2026-11-24-v9'', ''2026-12-28-v10'')'
        );
        updated_definition := replace(updated_definition, 'interval ''168 hours''', 'interval ''720 hours''');

      WHEN 'approve_studyspace_guardian_link_consent' THEN
        IF position('interval ''168 hours''' IN definition) = 0
          OR position('and terms_version = ''2026-11-24-v9''' IN definition) = 0 THEN
          RAISE EXCEPTION 'Unexpected guardian approval function definition for %', fn.proname;
        END IF;
        updated_definition := replace(
          updated_definition,
          'and terms_version = ''2026-11-24-v9''',
          'and terms_version in (''2026-11-24-v9'', ''2026-12-28-v10'')'
        );
        updated_definition := replace(updated_definition, 'interval ''168 hours''', 'interval ''720 hours''');

      WHEN 'complete_public_studyspace_enrolment' THEN
        IF position('interval ''168 hours''' IN definition) = 0
          OR position('terms_version = ''2026-11-24-v9''' IN definition) = 0 THEN
          RAISE EXCEPTION 'Unexpected public enrolment function definition for %', fn.proname;
        END IF;
        updated_definition := replace(updated_definition, 'interval ''168 hours''', 'interval ''720 hours''');
        updated_definition := replace(
          updated_definition,
          'terms_version = ''2026-11-24-v9''',
          'terms_version = ''2026-12-28-v10'''
        );

      WHEN 'complete_studyspace_enrolment' THEN
        IF position('interval ''168 hours''' IN definition) = 0
          OR position('terms_version = ''2026-11-24-v9''' IN definition) = 0 THEN
          RAISE EXCEPTION 'Unexpected PIN enrolment function definition for %', fn.proname;
        END IF;
        updated_definition := replace(updated_definition, 'interval ''168 hours''', 'interval ''720 hours''');
        updated_definition := replace(
          updated_definition,
          'terms_version = ''2026-11-24-v9''',
          'terms_version = ''2026-12-28-v10'''
        );

      WHEN 'redeem_studyspace_pin' THEN
        IF position('interval ''168 hours''' IN definition) = 0 THEN
          RAISE EXCEPTION 'Unexpected enrolment PIN redemption function definition for %', fn.proname;
        END IF;
        updated_definition := replace(updated_definition, 'interval ''168 hours''', 'interval ''720 hours''');

      WHEN 'is_active_studyspace_learner' THEN
        IF position('terms_version in (''2026-11-09-v8'', ''2026-11-24-v9'')' IN definition) = 0 THEN
          RAISE EXCEPTION 'Unexpected active learner policy function definition for %', fn.proname;
        END IF;
        updated_definition := replace(
          updated_definition,
          'terms_version in (''2026-11-09-v8'', ''2026-11-24-v9'')',
          'terms_version in (''2026-11-09-v8'', ''2026-11-24-v9'', ''2026-12-28-v10'')'
        );

      WHEN 'submit_studyspace_guardian_link_consent' THEN
        IF position('p_terms_version is distinct from ''2026-11-24-v9''' IN definition) = 0 THEN
          RAISE EXCEPTION 'Unexpected guardian consent submission function definition for %', fn.proname;
        END IF;
        updated_definition := replace(
          updated_definition,
          'p_terms_version is distinct from ''2026-11-24-v9''',
          'p_terms_version is null or p_terms_version not in (''2026-11-24-v9'', ''2026-12-28-v10'')'
        );

      WHEN 'accept_studyspace_terms' THEN
        IF position('p_terms_version is distinct from ''2026-11-24-v9''' IN definition) = 0 THEN
          RAISE EXCEPTION 'Unexpected terms acceptance function definition for %', fn.proname;
        END IF;
        updated_definition := replace(
          updated_definition,
          'p_terms_version is distinct from ''2026-11-24-v9''',
          'p_terms_version is distinct from ''2026-12-28-v10'''
        );
    END CASE;

    IF updated_definition = definition THEN
      RAISE EXCEPTION 'The 30-day trial migration did not change %', fn.proname;
    END IF;

    EXECUTE updated_definition;
    updated_count := updated_count + 1;
  END LOOP;

  IF updated_count <> 8 THEN
    RAISE EXCEPTION 'Expected to update eight trial and terms functions; updated %', updated_count;
  END IF;
END
$migration$;

-- Intentionally no UPDATE to public.profiles: active learner expiry timestamps
-- are historical entitlements and must not be extended or shortened retroactively.
