-- Private review aid before approving an edition. Find different puzzle IDs
-- that share at least 80% of the smaller grid's slots and answers (minimum 3).
with slots as (
    select distinct puzzle_id, row_no, col_no, direction, answer
    from puzzle_import.current_readings where review <> 'rejected'
), sizes as (
    select puzzle_id, count(*) as n from slots group by puzzle_id
)
select a.puzzle_id as first_grid, b.puzzle_id as second_grid,
       count(*) as overlap, least(x.n,y.n) as smaller_grid
from slots a join slots b using(row_no,col_no,direction,answer)
join sizes x on x.puzzle_id=a.puzzle_id
join sizes y on y.puzzle_id=b.puzzle_id
where a.puzzle_id < b.puzzle_id
group by a.puzzle_id,b.puzzle_id,x.n,y.n
having count(*) >= greatest(3, least(x.n,y.n)*0.8);
