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

[The web client](../web/public/search.js) calls [kryssklart_sok](../database/search/api.sql) with a 1–21 character pattern using A–Z, Å, Ä, Ö and ? for unknown letters. The offset starts at zero and increases by 12. The response includes the total across all pages. The [client tests](../web/test/search.test.js) use this synthetic final page.

```json
{"monster":"A?G??","start_rad":12}
```

```json
{"total":13,"words":["ARGON"]}
```

Both search modes return the full match count but serve at most ten pages of twelve results. Patterns without known letters allow two pages. For example, an all-unknown pattern at offset 24 formerly returned a page when enough words matched. It now returns SQLSTATE 22023. The client asks for a narrower query instead. Cached clients can show a generic error at the boundary. All RPCs return HTTP 429 on throttling with a positive integer string in `details` giving seconds until retry. Older responses without this field use a one-minute fallback.

## Ingestion to Supabase

[The current builders](../handbook/data-sources.md) generate private inputs for the [Supabase import](../database/search/README.md). They use normalized lookup keys and space-separated answers. [The index check](../ingestion/fakta/kontroll.mjs) exercises the baseline lookup. Private observations reside in an unexposed Supabase schema. The web app receives only answers and counts for an exact match.

## Puzzle observations v1

The [JSON Schema](clue-observation.v1.schema.json) and [synthetic example](examples/observation.json) define the handoff for future puzzle parsers. This format is separate from the current search indexes. The sample is verified but has unknown publication rights, so it must stay out of an index.

- Identify an observation by source, stable puzzle ID and first answer cell (one-based row, column and direction). Reprocessing that slot is idempotent. Conflicting readings go to review. Count independently observed puzzles once per clue and answer.
- Preserve the original clue. Derive the lookup form with the same rules as [normalizeClue](../web/public/match.js). Each question mark in a pending answer represents one unreadable cell.
- Validate length against the actual number of cells and check crossings separately. The schema checks shape and allowed values. It cannot verify provenance, matching lengths or rights.
- Export only reviewed, complete answers of 1–10 letters with `review=verified`, `rights=public_index` and documented permission for the specific source. Keep longer readings, uncertain entries and evaluation puzzles out of the web index.
- Keep dictionary entries, editorial suggestions and generated clues separate from observed puzzle frequencies. See the [duplicate and conflict examples](../ingestion/README.md).

## Reviewed clue lookup

POST to `/rest/v1/rpc/kryssklart_answers` with `nyckel` and zero-based `start_rad`. Each page returns up to twelve ordered words, a total and a wiki array for attribution. Example response is `{"total":1,"words":["KABA"],"wiki":[]}`.

Cached clients POST to `/rest/v1/rpc/kryssklart_ledtrad` with a single field `nyckel`. Use lowercase hex SHA-256 of UTF-8 bytes from normalizeClue. Example response for a synthetic lookup is `[{"answer":"MUSIK","puzzles":2}]`. Unknown keys yield an empty array. Wildcards, null and malformed keys are invalid. The response has up to 12 distinct answers of 1–21 letters sorted by distinct puzzle count. Group clue answers by length in the browser. Known letters apply only to the separate word search.

The private permission `public_lookup` permits exact lookups of verified, conflict-free readings. It never qualifies for the legacy static export. New imports still start pending with unknown rights. See the [database upgrade](../database/README.md#reviewed-clue-lookup).

### Private inflection lookup

The dictionary source `inflection` is reserved for [generated single-word forms](../database/search/README.md#private-inflections-26-and-69). The existing digest, answer, source key, RPCs and response formats remain unchanged. Within each final answer length, reviewed frequencies rank first, then exact dictionary answers, then inferred answers. Duplicate answers retain exact priority and original attribution. No puzzle frequency is inferred. Neither the offline client nor the separate letter index receives a generated dictionary.

## Voluntary error reports

Ordinary lookups keep the existing request and response. For example, a letter lookup still sends `{"monster":"B?K","start_rad":0}`. Only explicit confirmation in the report dialog posts the following JSON to `public.kryssklart_report`.

```json
{"kind":"letters","term":"B?K","choice":"BOK","note":"","page_start":0}
```

For `clue`, send the displayed normalized lookup key as plain text, e.g. `gås runt i mekka`, with `KABA`. The server recomputes the digest. Use the original zero-based page offset for the selected answer. Notes are optional strings of up to 400 characters. Only JSON `true` confirms storage. A stale or unrelated answer returns false. Use the existing 429 retry convention. See [private review and expiry](../database/reports/README.md).

## Automatic search statistics (#35)

[Search pages](../web/public/search.js) keep their current shape. On the published site, unless DNT or GPC is enabled, a settled result also sends a separate POST to `observe_search`. This RPC has no result data. For example, a completed letter search can send

```json
{"event_id":"00000000-0000-4000-8000-000000000001","kind":"letters","term":"B?K","method":"form","outcome":"ok","matches":0,"elapsed_ms":125}
```

The example is synthetic. A successful empty page uses zero. Errors, timeouts and throttling use null for both term and matches. UUIDs are unique per delivery, with no cross-search identifier. The RPC is outside the monitored search prefix. Never add terms or event IDs to Mixpanel. Older clients continue to search without reporting. See the [retention and access guide](../database/analytics/README.md).

For #112 the same payload accepts `method: "deeplink"` or `method: "shared_link"` for first-page searches restored from untagged and Dela-generated URLs respectively. The letter pattern in `#b=b_k` maps to the existing `B?K` term. Apply the [statistics upgrade](../database/analytics/README.md#search-link-upgrade-112) before the new client. Existing methods and lookup RPCs remain compatible.
