-- Apply after the private import schema and original word search, in a UTF-8 database.
-- The client sends an exact normalized key. Keep the static ten-cell export separate.
-- Lookup-only publication must never authorize the legacy downloadable index.
alter table puzzle_import.permissions
  drop constraint permissions_rights_check,
  add constraint permissions_rights_check
    check (rights in ('unknown','restricted','public_index','public_lookup'));

create function puzzle_import.clue_key(clue text)
returns text language sql immutable strict parallel safe set search_path = ''
as $$ select encode(sha256(convert_to(clue, 'UTF8')), 'hex') $$;
revoke all on function puzzle_import.clue_key(text) from public, anon, authenticated, service_role;
create index observations_clue_key on puzzle_import.observations
    (puzzle_import.clue_key(normalized_clue));
analyze puzzle_import.observations;

-- An indexed query with the same per-slot conflict semantics as current_readings.
-- Only the requested clue and competing readings of its slots enter the query.
create function kryssklart.clue_answers(nyckel text)
returns table (answer text, puzzles bigint)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if nyckel is null or octet_length(nyckel) <> 64
     or nyckel collate "C" !~ '^[0-9a-f]{64}$' then
    raise exception 'Ogiltig söknyckel' using errcode = '22023';
  end if;
  return query
    with candidates as materialized (
      select o.id, o.puzzle_id, o.row_no, o.col_no, o.direction, o.answer
      from puzzle_import.observations o
      where puzzle_import.clue_key(o.normalized_clue) = nyckel
        and o.answer collate "C" ~ '^[A-ZÅÄÖ]{1,21}$'
    )
    select c.answer, count(distinct c.puzzle_id)
    from candidates c
    where (select r.decision from puzzle_import.reviews r
           where r.observation_id=c.id order by r.id desc limit 1) = 'verified'
      and exists (
        select 1 from puzzle_import.evidence e
        join puzzle_import.grids g on g.id=e.grid_id
        join puzzle_import.documents d on d.id=g.document_id
        join puzzle_import.batches b using(batch_id)
        where e.observation_id=c.id and b.withdrawn_at is null
          and (select p.rights from puzzle_import.permissions p
               where p.document_id=d.id order by p.id desc limit 1) in ('public_index','public_lookup')
      )
      and not exists (
        select 1 from puzzle_import.observations other
        join puzzle_import.evidence e on e.observation_id=other.id
        join puzzle_import.grids g on g.id=e.grid_id
        join puzzle_import.documents d on d.id=g.document_id
        join puzzle_import.batches b using(batch_id)
        where (other.puzzle_id,other.row_no,other.col_no,other.direction)
            = (c.puzzle_id,c.row_no,c.col_no,c.direction)
          and other.id <> c.id and b.withdrawn_at is null
          and (select r.decision from puzzle_import.reviews r
               where r.observation_id=other.id order by r.id desc limit 1)
               is distinct from 'rejected'
      )
    group by c.answer order by 2 desc, 1
    limit 100;
end;
$$;
revoke all on function kryssklart.clue_answers(text) from public, anon, authenticated, service_role;
grant execute on function kryssklart.clue_answers(text) to anon, authenticated;

create function public.kryssklart_ledtrad(nyckel text)
returns table (answer text, puzzles bigint)
language sql stable security invoker set search_path = ''
as $$ select * from kryssklart.clue_answers(nyckel) $$;
revoke all on function public.kryssklart_ledtrad(text) from public, anon, authenticated, service_role;
grant execute on function public.kryssklart_ledtrad(text) to anon, authenticated;
notify pgrst, 'reload schema';
