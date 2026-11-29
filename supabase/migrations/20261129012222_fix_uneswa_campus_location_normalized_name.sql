update public.studyspace_institutions
set town='Mbabane Campus (Health Sciences); Kwaluseni; Luyengo',
    region='Hhohho and Manzini',
    source_url='https://www.uniswa.sz/about/contacts/',
    source_title='University of Eswatini official campus contacts',
    source_version='Official campus directory checked 29 November 2026',
    source_checked_at=now(),
    notes=concat_ws(' ',nullif(notes,''),'Campus locations confirmed from the University of Eswatini official contacts page. The Mbabane campus hosts Health Sciences; Kwaluseni and Luyengo are additional campuses.'),
    metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object('campuses',jsonb_build_array('Mbabane Campus (Health Sciences)','Kwaluseni Campus','Luyengo Campus'),'location_source','University of Eswatini official contacts page','location_checked_at','2026-11-29'),
    updated_at=now()
where country='Eswatini' and normalized_name='university of eswatini (uneswa)';
