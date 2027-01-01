-- Disposable CI only, after the original search suite. Replace the lookup
-- stub with the real 002 migration over a minimal synthetic editorial schema.
drop function public.kryssklart_ledtrad(text);
drop function kryssklart.clue_answers(text);
create schema puzzle_import;
create table puzzle_import.batches(batch_id text primary key, expected_rows int, withdrawn_at timestamptz);
create table puzzle_import.documents(id bigint generated always as identity primary key,
  batch_id text references puzzle_import.batches, source_id text, edition text,
  pdf_sha256 text, parser_version text, skipped int);
create table puzzle_import.puzzles(id bigint generated always as identity primary key);
create table puzzle_import.grids(id bigint generated always as identity primary key,
  document_id bigint references puzzle_import.documents, puzzle_id bigint references puzzle_import.puzzles,
  local_id text, fingerprint text);
create table puzzle_import.observations(id bigint generated always as identity primary key,
  puzzle_id bigint references puzzle_import.puzzles, row_no int, col_no int, direction text,
  normalized_clue text, answer text);
create table puzzle_import.evidence(grid_id bigint references puzzle_import.grids,
  observation_id bigint references puzzle_import.observations, clue text, trace jsonb);
create table puzzle_import.permissions(id bigint generated always as identity primary key,
  document_id bigint references puzzle_import.documents,
  rights text check(rights in ('unknown','restricted','public_index')), basis text);
create table puzzle_import.reviews(id bigint generated always as identity primary key,
  observation_id bigint references puzzle_import.observations, decision text, reviewer text);
do $$
declare t regclass;
begin
  for t in select oid from pg_class where relnamespace='puzzle_import'::regnamespace and relkind='r'
  loop
    execute format('alter table %s enable row level security',t);
  end loop;
end $$;
