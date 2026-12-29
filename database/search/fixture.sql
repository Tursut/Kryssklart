-- Disposable empty PostgreSQL database only. Simulate the existing reviewed service.
create role anon;
create role authenticated;
create role service_role;
\ir ../01-ordlista.sql
\ir ../03-sok.sql
insert into kryssklart.ord values ('BOK',3,true,1);
create function kryssklart.clue_answers(nyckel text) returns table(answer text,puzzles bigint)
language sql as $$ select 'BOK'::text,2::bigint where nyckel=repeat('a',64) $$;
create function public.kryssklart_ledtrad(nyckel text) returns table(answer text,puzzles bigint)
language sql as $$ select * from kryssklart.clue_answers(nyckel) $$;
