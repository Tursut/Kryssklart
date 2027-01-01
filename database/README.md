# Importing the Kryssklart word list

See the [runtime role matrix and reversible access upgrade](access/README.md) before changing function ownership or grants.

Before running SQL, see the [Supabase tour, ER diagram and worked searches](../handbook/database-map.md) and [Swedish offline guide](../handbook/sa-fungerar-kryssklart.html).

For the existing installation follow the [dictionary upgrade](search/README.md).

The initial import has already run in Kryssklart. This procedure targets a fresh database with the Supabase roles `anon` and `authenticated`. It stops if the application schema exists.

Read the [database rules](AGENTS.md) before making changes. See the [ingestion guide](../ingestion/README.md) for new clue sources.

## Sources

- Språkbanken (2017). [SALDOs morfologi](https://doi.org/10.23695/agcm-ny22). [Download saldom.xml](https://svn.spraakbanken.gu.se/sb-arkiv/pub/lmf/saldom/saldom.xml).
- Zechner, Niklas (2025). [Frekvenslexikonet Flex](https://doi.org/10.23695/7kq9-6n10). [Download flex.csv.zip](https://sprakbanken.se/nedladdningar/flex.csv.zip).

Språkbanken distributes both under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Keep attribution, license and modification notes when redistributing. We select single words of 1–10 letters, exclude compound fragments and certain word classes, normalize case and Unicode NFC, deduplicate entries and average frequency per million across three Flex text types. Missing frequencies become zero. A form counts as a base form when it matches at least one associated lemma.

## Reproduce the import

Place both source files in a working directory outside the repository. Run the commands there with Python 3, lxml and the PostgreSQL client `psql`. Replace the example path with your checkout path. Configure a test connection using standard PostgreSQL environment variables and a local password file. Keep credentials outside Git.

```sh
python3 /path/to/Kryssklart/ingestion/words/extrahera.py
psql -X -f /path/to/Kryssklart/database/import.psql
```

The client reads `data.tsv`. A checksum mismatch or error rolls the transaction back. This version has 313,912 word forms, 64,929 base forms and 174,476 entries with positive frequency. The SHA-256 of `data.tsv` is `37a7865449b8bee8b1ba6d4c26319985fbd86601b4eed32aad34b47df592747a`.

For a new dataset, review selection criteria, update the expected count and checksum and adjust the search offset limit. The original Supabase import used batches and verified the data before creating the search function.

## Access

The table in `kryssklart` is private. Row-level security is enabled without an allowing policy. Client roles have no direct table privileges. The exposed function `public.kryssklart_sok` calls a restricted read function with a fixed search path in the private schema. Expose only `public` via the Data API for this app. For a different project, change the URL and publishable client key in `web/public/search.js`.

```sql
select public.kryssklart_sok('A?G??', 0);
select public.kryssklart_sok('A?G??', 12);
select public.kryssklart_sok('B?K');
```

Each result contains up to twelve words and a total count. The endpoint is public and the app has no per-user rate limit.

## Private crossword data

The [puzzle import runbook](observations/README.md) covers a separate additive migration, validation, review, permissions and withdrawal. Keep this workflow independent of the word-list installation above.

## Reviewed clue lookup

The existing short-word RPC is unchanged. For upgrades install [002_clue_lookup.sql](observations/002_clue_lookup.sql) in one transaction on a UTF-8 database with the original word schema and the [private observation schema from #19](https://github.com/Tursut/Kryssklart/pull/19). It adds a lookup permission, an index and an exact-key RPC. No content is authorized by the migration. Keep the private schemas unexposed. Test [test_lookup.sql](observations/test_lookup.sql) in isolation using psql with ON_ERROR_STOP enabled. Use a standard PostgreSQL client for SQL checks.

After review, append decisions for the exact authorized observations and source documents in a private transaction. Use verified reviews and public_lookup rights for per-clue access. Pending, rejected, incomplete, unlicensed, conflicted or withdrawn readings are excluded. Later decisions apply on the next search without an index export. The legacy eligible_pairs view is for static permissions only.

Only a normalized lookup digest is sent in the request body. It is deterministic and can identify known queries. Do not log keys in analytics or treat them as anonymous. The public endpoint does not expose a list of clues. Repeated individual searches are possible.

For rollback, revoke execute on public.kryssklart_ledtrad(text) and kryssklart.clue_answers(text) from anon and authenticated in a transaction. Reload the API schema and restore the previous Pages tree. Retain the permission history, schema and index. To withdraw specific answers append superseding decisions after checking the latest state. Never overwrite newer decisions.

## Refresh the homepage counts

After importing and reviewing a batch, changing permissions, withdrawing data or updating Synlex, run [tagline-counts.sql](tagline-counts.sql) in the private Supabase SQL editor for Kryssklart. It reads the full current dataset and returns one row. Never add a new batch size to a previous count. The same clue can occur in many crosswords.

| Metric | What counts | Verified total for #113 |
| --- | --- | ---: |
| `crossword_clues` | Each distinct normalized clue with at least one answer eligible for public lookup | 166,411 |
| `synonym_pairs` | Each unordered Synlex pair | 18,689 |

- Mirror [clue lookup](observations/002_clue_lookup.sql). Require a verified, conflict-free reading, an eligible answer and evidence in an active batch with current public lookup or index rights. Repeated clues and different answers to the same clue count once. Dictionary definitions, generated templates and word forms add nothing to this count.
- The Swedish tagline uses “synonymer” for synonym relationships. The unit is a pair, so the count differs from the number of distinct answer words. For Synlex, convert each answer to the same lowercase lookup key as the input. Sort the two keys within each pair and count distinct pairs. For example, `snabb → kvick` and `kvick → snabb` count once. One-way entries also count once. Exclude self-pairs.

The static [homepage tagline](../web/public/index.html) reads “Korsordshjälp med tiotusentals ledtrådar och synonymer”. Keep the two totals separate and verify that the wording still fits after each import. The rounded values `display_clues` and `display_pairs` are for reference only. The homepage makes no request for counts.

When the wording changes, run the [web checks](../handbook/testing.md) and publish through the [Pages release process](../handbook/deployment.md).

## Voluntary error reports

After the search upgrade, follow the separate [report queue migration and private job guide](reports/README.md) for #72.
