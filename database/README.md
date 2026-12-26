# Importing the Kryssklart word list

The initial import has already run in Kryssklart. This procedure targets a fresh database with the Supabase roles `anon` and `authenticated`. It stops if the application schema exists.

Read the [database rules](AGENTS.md) before making changes. See the [ingestion guide](../ingestion/README.md) for new clue sources.

## Sources

- Språkbanken (2017). [SALDOs morfologi](https://doi.org/10.23695/agcm-ny22). [Download saldom.xml](https://svn.spraakbanken.gu.se/sb-arkiv/pub/lmf/saldom/saldom.xml).
- Zechner, Niklas (2025). [Frekvenslexikonet Flex](https://doi.org/10.23695/7kq9-6n10). [Download flex.csv.zip](https://sprakbanken.se/nedladdningar/flex.csv.zip).

Språkbanken distributes both under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Keep attribution, license and modification notes when redistributing. We select single words of 1–10 letters, exclude compound fragments and certain word classes, normalize case and Unicode NFC, deduplicate entries and average frequency per million across three Flex text types. Missing frequencies become zero. A form counts as a base form when it matches at least one associated lemma.

## Reproduce the import

Place both source files in a working directory outside the repository. Run the commands there with Python 3, lxml and the PostgreSQL client `psql`. Replace the example path with your checkout path. Configure a test connection using standard PostgreSQL environment variables and a local password file. Keep credentials outside Git.

```sh
python3 /path/to/Kryssklart/database/extrahera.py
psql -X -f /path/to/Kryssklart/database/import.psql
```

The client reads `data.tsv`. A checksum mismatch or error rolls the transaction back. This version has 313,912 word forms, 64,929 base forms and 174,476 entries with positive frequency. The SHA-256 of `data.tsv` is `37a7865449b8bee8b1ba6d4c26319985fbd86601b4eed32aad34b47df592747a`.

For a new dataset, review selection criteria, update the expected count and checksum and adjust the search offset limit. The original Supabase import used batches and verified the data before creating the search function.

## Access

The table in `kryssklart` is private. Row-level security is enabled without an allowing policy. Client roles have no direct table privileges. The exposed function `public.kryssklart_sok` calls a restricted read function with a fixed search path in the private schema. Expose only `public` via the Data API for this app. For a different project, change the URL and publishable client key in `docs/search.js`.

```sql
select public.kryssklart_sok('A?G??', 0);
select public.kryssklart_sok('A?G??', 12);
select public.kryssklart_sok('B?K');
```

Each result contains up to twelve words and a total count. The endpoint is public and the app has no per-user rate limit.

## Rebuild the synonym index

Download [synpairs.xml from Folkets synonymlexikon](https://folkets-lexikon.csc.kth.se/lexikon/synpairs.xml) and put it next to `data.tsv` in the working directory. Run the following command there.

```sh
python3 /path/to/Kryssklart/database/ledtradar.py
```

The script generates `docs/synlex.js` without changing the database. It normalizes case and spacing, merges duplicates, keeps answers found in `data.tsv` and ranks them by Synlex ratings. A few entries use manually selected answers. Preserve the copyright, terms and modification notice in the distributed file. The 2020-02-22 version of `synpairs.xml` has SHA-256 `6dad0c2fe58b909fbf2999512017b0008a0e09ad84dd595995f6388ca96ad147`.
