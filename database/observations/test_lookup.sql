-- Run in an isolated UTF-8 test database after 001_private.sql and 002_clue_lookup.sql.
begin;
do $$
declare
  b text := repeat('f',64);
  doc bigint;
  grid bigint;
  puzzle bigint;
  obs bigint;
  other_id bigint;
  k text := puzzle_import.clue_key('syntetisk testfråga 2048');
begin
  insert into puzzle_import.batches(batch_id,expected_rows) values(b,1);
  insert into puzzle_import.documents(batch_id,source_id,edition,pdf_sha256,parser_version,skipped)
    values(b,'fixture','1',b,'test',0) returning id into doc;
  insert into puzzle_import.puzzles default values returning id into puzzle;
  insert into puzzle_import.grids(document_id,puzzle_id,local_id,fingerprint)
    values(doc,puzzle,'fixture',b) returning id into grid;
  insert into puzzle_import.observations(puzzle_id,row_no,col_no,direction,normalized_clue,answer)
    values(puzzle,1,1,'down','syntetisk testfråga 2048','TESTBOKSTAV') returning id into obs;
  insert into puzzle_import.evidence values(grid,obs,'fixture','{}');
  insert into puzzle_import.permissions(document_id,rights,basis) values(doc,'public_lookup','test');
  assert not exists(select from public.kryssklart_ledtrad(k));
  insert into puzzle_import.reviews(observation_id,decision,reviewer) values(obs,'verified','test');
  assert (select puzzles from public.kryssklart_ledtrad(k) where answer='TESTBOKSTAV')=1;
  insert into puzzle_import.observations(puzzle_id,row_no,col_no,direction,normalized_clue,answer)
    values(puzzle,1,1,'down','annan testfråga','TESTBOKSTAV') returning id into other_id;
  insert into puzzle_import.evidence values(grid,other_id,'fixture','{}');
  assert not exists(select from public.kryssklart_ledtrad(k));
  insert into puzzle_import.reviews(observation_id,decision,reviewer) values(other_id,'rejected','test');
  assert exists(select from public.kryssklart_ledtrad(k));
  insert into puzzle_import.permissions(document_id,rights,basis) values(doc,'restricted','test');
  assert not exists(select from public.kryssklart_ledtrad(k));
  insert into puzzle_import.permissions(document_id,rights,basis) values(doc,'public_lookup','test');
  update puzzle_import.batches set withdrawn_at=now() where batch_id=b;
  assert not exists(select from public.kryssklart_ledtrad(k));
  assert not has_schema_privilege('anon','puzzle_import','usage');
  assert not has_schema_privilege('authenticated','puzzle_import','usage');
end $$;
set local role anon;
select * from public.kryssklart_ledtrad(repeat('0',64));
do $$
begin
  perform public.kryssklart_ledtrad('%');
  raise exception 'Unexpected wildcard';
exception when invalid_parameter_value then null;
end $$;
set local role authenticated;
select * from public.kryssklart_ledtrad(repeat('0',64));
rollback;
