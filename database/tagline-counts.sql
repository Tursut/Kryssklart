-- Private, read-only check after imports. Return aggregate counts only.
with latest_rights as (
  select distinct on (document_id) document_id, rights
  from puzzle_import.permissions
  order by document_id, id desc
), clues as (
  -- Match the active, verified readings eligible for kryssklart.clue_answers.
  select count(distinct c.normalized_clue collate "C") as crossword_clues
  from puzzle_import.current_readings c
  join puzzle_import.evidence e on e.observation_id = c.id
  join puzzle_import.grids g on g.id = e.grid_id
  join puzzle_import.documents d on d.id = g.document_id
  join puzzle_import.batches b using (batch_id)
  join latest_rights p on p.document_id = d.id
  where c.review = 'verified' and not c.conflict
    and b.withdrawn_at is null
    and p.rights in ('public_index', 'public_lookup')
    and c.answer collate "C" ~ '^[A-ZÅÄÖ]{1,21}$'
), synonyms as (
  -- Match the Swedish lowercase spelling of the stored Synlex lookup keys.
  select digest, puzzle_import.clue_key(translate(answer,
    'ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖ', 'abcdefghijklmnopqrstuvwxyzåäö')) collate "C" as target
  from kryssklart.dictionary
  where source = 'synlex'
), pairs as (
  select count(distinct (least(digest, target), greatest(digest, target))) as synonym_pairs
  from synonyms
  where digest <> target
)
-- Keep both thresholds strictly below the actual counts for “Över”.
select crossword_clues, synonym_pairs,
       (crossword_clues - 1) / 10000 * 10000 as display_clues,
       (synonym_pairs - 1) / 1000 * 1000 as display_pairs
from clues cross join pairs;
