update public.studyspace_institutions
set town='Mbabane (ESHEC-reported location; current campus address to be reconfirmed)',
    region='Hhohho',
    source_url='https://eshec.org.sz/wp-content/uploads/2025/09/0_ESHEC_Newsletter_Jan-2024_Final_240221_131746.pdf',
    source_title='ESHEC Newsletter October–December 2023 compliance visit locations',
    source_version='2023 Q4 compliance visit record',
    source_checked_at=now(),
    notes=concat_ws(' ',nullif(notes,''),'ESHEC reported Emergency Medical Rescue College in Mbabane during its October–December 2023 compliance monitoring visits. The current street address should be reconfirmed with the institution before use for navigation.'),
    metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object('location_source','ESHEC Newsletter October–December 2023 compliance visit locations','location_verification_status','historical_official_source_current_address_to_confirm','location_checked_at','2026-11-29'),
    updated_at=now()
where country='Eswatini' and normalized_name='emergency medical rescue college (emrc)';
