# Interfaces between areas

Coordinate changes with both sides of each interface. Preserve the current format while older clients still use it. Add a new version for incompatible formats and test both versions during the transition.

## Word list to database

[The extractor](../ingestion/words/extrahera.py) writes UTF-8 `data.tsv` without a header. [The import](../database/import.psql) expects tab-separated columns in the order defined in [the SQL schema](../database/01-ordlista.sql).

| Position | Column | Meaning |
| --- | --- | --- |
| 1 | ord | Unique uppercase Swedish word, 1–10 cells |
| 2 | langd | Number of letters |
| 3 | grundform | 1 for a base form, 0 otherwise |
| 4 | frekvens | Nonnegative frequency, rounded to seven decimal places |

[The import guide](../database/README.md) records the current checksum. Sample files and raw data stay outside the public tree.

## Database to web

[The web client](../web/public/search.js) calls [kryssklart_sok](../database/03-sok.sql) with a 1–10 character pattern using A–Z, Å, Ä, Ö and ? for unknown letters. The offset starts at zero and increases by 12. The response includes the total across all pages. The [client tests](../web/test/search.test.js) use this synthetic final page.

```json
{"monster":"A?G??","start_rad":12}
```

```json
{"total":13,"words":["ARGON"]}
```

## Ingestion to web

[The current builders](../handbook/data-sources.md) generate static dictionaries directly in `web/public/`. They use normalized lookup keys and space-separated answers. [The index check](../ingestion/fakta/kontroll.mjs) exercises the actual browser lookup. No puzzle observation is sent directly to the browser or written to Supabase.

## Puzzle observations v1

The [JSON Schema](clue-observation.v1.schema.json) and [synthetic example](examples/observation.json) define the handoff for future puzzle parsers. This format is separate from the current search indexes. The sample is verified but has unknown publication rights, so it must stay out of an index.

- Identify an observation by source, stable puzzle ID and first answer cell (one-based row, column and direction). Reprocessing that slot is idempotent. Conflicting readings go to review. Count independently observed puzzles once per clue and answer.
- Preserve the original clue. Derive the lookup form with the same rules as [normalizeClue](../web/public/match.js). Each question mark in a pending answer represents one unreadable cell.
- Validate length against the actual number of cells and check crossings separately. The schema checks shape and allowed values. It cannot verify provenance, matching lengths or rights.
- Export only reviewed, complete answers of 1–10 letters with `review=verified`, `rights=public_index` and documented permission for the specific source. Keep longer readings, uncertain entries and evaluation puzzles out of the web index.
- Keep dictionary entries, editorial suggestions and generated clues separate from observed puzzle frequencies. See the [duplicate and conflict examples](../ingestion/README.md).
