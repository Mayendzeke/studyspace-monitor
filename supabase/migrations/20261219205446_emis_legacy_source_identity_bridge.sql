-- Keep EMIS source rows distinct when identical school names appear in multiple regions.
-- normalized_name is generated, so clients must not supply it during INSERT/UPSERT.
DROP INDEX IF EXISTS public.studyspace_institutions_lookup_idx;
ALTER TABLE public.studyspace_institutions
  DROP CONSTRAINT IF EXISTS studyspace_institutions_country_normalized_name_key;
ALTER TABLE public.studyspace_institutions
  DROP COLUMN normalized_name;
ALTER TABLE public.studyspace_institutions
  ADD COLUMN normalized_name text
  GENERATED ALWAYS AS (
    CASE
      WHEN COALESCE(metadata->>'dataset', '') IN ('emis_school_directory_candidates', 'emis_school_directory', 'eswatini_emis_school_list')
       AND COALESCE(
         NULLIF(metadata->>'school_code', ''),
         NULLIF(metadata->>'source_row_id', ''),
         NULLIF(metadata->>'source_identity', ''),
         NULLIF(metadata->>'emis_school_code', '')
       ) IS NOT NULL
      THEN
        lower(regexp_replace(trim(name), '\s+', ' ', 'g'))
        || ' [emis:'
        || lower(COALESCE(
          NULLIF(metadata->>'school_code', ''),
          NULLIF(metadata->>'source_row_id', ''),
          NULLIF(metadata->>'source_identity', ''),
          NULLIF(metadata->>'emis_school_code', '')
        ))
        || ']'
      ELSE lower(regexp_replace(trim(name), '\s+', ' ', 'g'))
    END
  ) STORED;
ALTER TABLE public.studyspace_institutions
  ADD CONSTRAINT studyspace_institutions_country_normalized_name_key
  UNIQUE (country, normalized_name);
CREATE INDEX studyspace_institutions_lookup_idx
  ON public.studyspace_institutions
  (country, institution_type, verification_status, normalized_name);
