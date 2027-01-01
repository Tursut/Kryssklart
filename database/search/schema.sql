-- Upgrade after 03-sok.sql and observations/002_clue_lookup.sql.
begin;
create table kryssklart.long_word (
  word text collate "C" primary key check (word ~ '^[A-ZÅÄÖ]{11,21}$'),
  length smallint generated always as (char_length(word)) stored,
  position integer not null check (position > 0),
  unique (length, position)
);
create table kryssklart.dictionary (
  digest text collate "C" check (digest ~ '^[0-9a-f]{64}$'),
  answer text collate "C" check (answer ~ '^[A-ZÅÄÖ]{1,21}$'),
  source text not null,
  primary key (digest, answer, source)
);
-- Fixed slots bound storage. No raw address or search term is stored.
create unlogged table kryssklart.quota (
  slot integer primary key, minute timestamptz not null, calls integer not null
);
alter table kryssklart.long_word enable row level security;
alter table kryssklart.dictionary enable row level security;
alter table kryssklart.quota enable row level security;
revoke all on kryssklart.long_word, kryssklart.dictionary, kryssklart.quota
  from public, anon, authenticated, service_role;
comment on table kryssklart.long_word is 'SALDO 2017 and Flex 2025, CC BY 4.0. Original ranking per length.';
commit;
