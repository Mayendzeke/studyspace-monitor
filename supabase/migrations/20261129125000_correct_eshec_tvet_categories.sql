-- Align institution types with the ESHEC August 2026 register's TVET sections.
update public.studyspace_institutions
set institution_type='tvet',
    metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object('eshec_category','Public TVET','category_source','ESHEC Higher Education Institution List – August 2026'),
    updated_at=now()
where country='Eswatini' and normalized_name in (
  'eswatini college of technology (ecot)',
  'eswatini cooperative development college (ecodec)'
);

update public.studyspace_institutions
set institution_type='tvet',
    metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object('eshec_category','Private TVET','category_source','ESHEC Higher Education Institution List – August 2026'),
    updated_at=now()
where country='Eswatini' and normalized_name in (
  'hillside college',
  'simavsheq',
  'solar training and renewable energy entrepreneurship centre'
);
