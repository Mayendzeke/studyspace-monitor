-- Preserve the full published EMIS contact and postal fields for Eswatini schools.
-- Existing rows remain null where the source did not provide a value.
alter table public.studyspace_institutions
  add column if not exists postal_address text,
  add column if not exists telephone text,
  add column if not exists mobile_phone text;

comment on column public.studyspace_institutions.postal_address is 'Postal address exactly as published by the source authority; null when not supplied.';
comment on column public.studyspace_institutions.telephone is 'Telephone number exactly as published by the source authority; null when not supplied.';
comment on column public.studyspace_institutions.mobile_phone is 'Mobile/cell number exactly as published by the source authority; null when not supplied.';
