-- One active batch can have several sources. A repeated observation is counted
-- once per document here, but only once across all sources in current_readings.
select d.batch_id, d.source_id, d.edition, d.skipped,
       count(distinct g.puzzle_id) as puzzles, count(*) as evidence_rows,
       count(distinct o.id) as distinct_readings,
       count(distinct o.id) filter(where o.review='pending') as pending,
       count(distinct o.id) filter(where o.review='verified') as verified,
       count(distinct o.id) filter(where o.review='rejected') as rejected,
       count(distinct o.id) filter(where o.conflict) as conflicts,
       count(distinct o.id) filter(where o.review='verified' and o.permitted
          and not o.conflict and o.answer ~ '^[A-ZÅÄÖ]{1,10}$') as eligible
from puzzle_import.documents d
join puzzle_import.batches b using(batch_id)
join puzzle_import.grids g on g.document_id=d.id
join puzzle_import.evidence e on e.grid_id=g.id
join puzzle_import.current_readings o on o.id=e.observation_id
where b.withdrawn_at is null
group by d.id order by d.id;
