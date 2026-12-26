-- Skapa enbart nya objekt. Avbryt om projektet redan använder namnet.
create schema kryssklart;
revoke all on schema kryssklart from public, anon, authenticated;

create table kryssklart.ord (
  ord text collate "C" primary key check (ord ~ '^[A-ZÅÄÖ]{1,10}$'),
  langd smallint not null check (langd = char_length(ord)),
  grundform boolean not null,
  frekvens numeric(14,7) not null check (frekvens between 0 and 1000000)
);
alter table kryssklart.ord enable row level security;
revoke all on kryssklart.ord from public, anon, authenticated;

comment on table kryssklart.ord is
  'SALDOs morfologi (2017), doi:10.23695/agcm-ny22. Flex (2025), doi:10.23695/7kq9-6n10. Språkbanken. CC BY 4.0. Urval för Kryssklart, normaliserat och frekvensberikat.';
comment on column kryssklart.ord.frekvens is
  'Genomsnitt per miljon i romaner, tidningar och webbforum. 0 om värde saknas.';
