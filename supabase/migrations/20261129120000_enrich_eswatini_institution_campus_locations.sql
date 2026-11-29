-- Add verified campus/locality information so searches for Mbabane can find institutions with campuses there.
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
where country='Eswatini' and normalized_name='university of eswatini uneswa';

update public.studyspace_institutions
set town='Motshane, Mbabane and Manzini campuses',
    region='Hhohho and Manzini',
    source_url='https://eshec.org.sz/wp-content/uploads/2026/08/ESHEC-HEI-List-Aug-2026_Final_V8.pdf',
    source_title='ESHEC Higher Education Institution List – August 2026',
    source_version='10 August 2026',
    source_checked_at=now(),
    notes=concat_ws(' ',nullif(notes,''),'ESHEC lists campuses in Motshane, Mbabane and Manzini. The record retains the multi-campus locality rather than implying one exclusive town.'),
    metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object('campuses',jsonb_build_array('Motshane','Mbabane','Manzini'),'location_source','ESHEC Higher Education Institution List – August 2026','location_checked_at','2026-11-29'),
    updated_at=now()
where country='Eswatini' and normalized_name='bsa training centre';
