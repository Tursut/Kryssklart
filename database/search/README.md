# Supabase search upgrade for #56

Upgrade a UTF-8 installation with the original 313,912 words, 03-sok.sql and observations/002_clue_lookup.sql. Keep the kryssklart and puzzle_import schemas outside the Data API. Take a private backup first. No production changes run on merge.

## Rehearsal

Use a full Git checkout and Node 24. Configure psql for an isolated clone using a private password file. Check the project and database before writing. CI uses fixture.sql **only in an empty disposable cluster** to stand in for the existing short-word and reviewed services. The synthetic ranking assertions in check.sql require that fixture.

```sh
set -eu
umask 077
npm test
node ingestion/fakta/kontroll.mjs
dir=$(mktemp -d)
node database/search/export.mjs > "$dir/load.sql"
sha256sum "$dir/load.sql"
psql -X -v ON_ERROR_STOP=1 -c 'select current_database(), current_user, count(*) from kryssklart.ord'
psql -X -v ON_ERROR_STOP=1 -f database/search/schema.sql
psql -X -v ON_ERROR_STOP=1 -f "$dir/load.sql"
psql -X -v ON_ERROR_STOP=1 -f database/search/api.sql
```

Supply licensed, trusted modules privately in the ignored database/input directory before running npm run test:private or exporting. Keep the three ignored editorial source files in private storage. Public CI uses sample.sql and never downloads production dictionaries. The sample words and empty reviewed map are regression fixtures only. The existing permission-filtered observation function remains authoritative. Never commit generated inputs or SQL exports. Preserve the [source notices](../../handbook/data-sources.md) and article attribution. Future refreshes regenerate the affected inputs and repeat the export and load steps only. Review expected totals in export.mjs for each new data version. A failed COPY or count check rolls back the transaction. Concurrent readers see the previous version until commit.

## Cutover

1. Confirm 520,194 long words and 142,630 distinct digest-answer pairs in addition to the existing short words. Compare the first two pages, Swedish ranking, synonym navigation, wiki links, Gås runt i Mekka → KABA and B?K → BOK against the baseline. Verify reviewed withdrawals against an isolated copy with real permissions.
2. Exercise anon and authenticated via PostgREST. Confirm denied table reads and direct internal lookups. Confirm the trusted gateway appends the client address as the final X-Forwarded-For value and strips spoofed suffixes. Verify two networks receive independent quotas. **Block rollout if this is false** and configure the trusted hop or enforce limits at the gateway. Missing headers share a fallback bucket. See the shared network limits below. Test HTTP 429 and recovery. Distributed collection remains possible.
3. After approval, repeat the reviewed database migration on the confirmed project. Smoke-test both client versions before publishing Pages. Verify the old asset URLs return 404 after cache expiry, inspect network traffic and check standalone behavior offline. Review release attachments and public forks separately. Previously published Git objects, cached files and downloaded copies cannot be recalled by this change.
4. For rollback before Pages release, leave the old client on the compatible API. For a data regression reload the prior validated snapshot. For a client regression pause search or deploy a corrected dictionary-free client. Restoring legacy Pages would expose full dictionaries again. Restore the private database backup only after coordinated rollback of dependent clients and review of intervening writes.

## Private inflections (#26 and #69)

Start from the #56 database with its private dictionary loaded. The importer reads direct reciprocal Synlex links from PostgreSQL, streams [SALDO morphology](../README.md#sources) (Språkbanken, 2017, CC BY 4.0) and writes derived rows only to the same private dictionary. It normalizes Swedish spelling, pairs noun number and definiteness, active verb tense/supine or adjective forms, and excludes ambiguous shared word classes, conflicting surface analyses, missing forms, competing variants and multiword entries. Homonyms within a word class can still share senses. Existing answers and observation counts are never copied into inferred rows.

Precomputation uses one indexed digest lookup per search. A lookup-time join would need a retained morphology index, resolution of both lemmas and filtering on each page. Either approach can use the same matching rules. The isolated rehearsal with 16,034 reciprocal pairs yielded 37,104 inferred rows across 18,303 keys (4,087,764 bytes of row data excluding indexes and page overhead). Production coverage depends on the loaded dictionary. No forms are shipped with the browser or offline build.

### Adjectives

Match the same SALDO tag on both sides, including neuter, plural and definite positive forms, comparatives, and indefinite or definite superlatives. Exclude genitives and multiword comparisons. Only use direct reciprocal pairs with exactly one shared word class (adjective) and at least one other adjective linked reciprocally to both under the same class rule. This conservative filter reduces propagation of erroneous source pairs and can omit legitimate synonyms. It never infers a new pair through a third word.

The rehearsal on the same baseline added 16,800 rows for a combined 53,904 inferred rows. Verify SNABBARE ↔ KVICKARE and SNABBAST ↔ KVICKAST, exclude SMALARE → TJOCKARE, and check the noun and verb cases again. To revert only this extension, refresh from the previous importer using the same source versions and prior reviewed count. No API migration is needed for this extension.

### Refresh procedure

Use a private PostgreSQL connection configured through libpq, a verified target and a backup. Rehearse on an isolated database first. Install Python 3, lxml and psycopg 3. Verify the input version before import. The tested SALDO XML SHA-256 is `8e484c61722e6ac1b40812aa09d9bea56852c178a95754d7406e752943ea05b2`. Keep source material outside the checkout. Run from the repository root.

```sh
psql -X -v ON_ERROR_STOP=1 -c 'select current_database(), current_user, source, count(*) from kryssklart.dictionary group by source'
psql -X -v ON_ERROR_STOP=1 -f database/search/api.sql
python3 ingestion/words/inflections.py < "$SALDO_XML"
```

The preview runs a full transaction and rolls back. After reviewing the result, repeat with the expected row count. The importer checks that Synlex stayed unchanged during extraction. Only the inflection subset is replaced atomically. Repeat after any full dictionary refresh, which clears inferred rows.

```sh
python3 ingestion/words/inflections.py --apply-count "$REVIEWED_COUNT" < "$SALDO_XML"
```

Verify both directions through the client, including MAGARNA and HOPPAT. Confirm that HOPPATS does not acquire SKUTTAT and SPRUNGIT does not acquire GLIPAT. Run the synthetic importer tests only against disposable fixtures. For initial rollback delete only rows where source='inflection' and restore the preceding api.sql. For refresh rollback restore the prior private inflection subset in one transaction. Production changes require release authorization.

## Search limits upgrade (#63)

Starting from the deployed #56 schema, save the previous API definitions and verify a restorable backup. Rehearse on an isolated copy. Apply only `database/search/api.sql` as the existing function owner with ON_ERROR_STOP. The transaction creates private usage tables, replaces the bounded functions and preserves the old quota table for rollback. Run check.sql only in the disposable fixture database. Verify gateway address handling as above, including IPv6, before rollout. Release the compatible client first. To revert, restore the previous api.sql from the verified release and check both clients. Remove obsolete counters after the rollback window.

All three RPCs count successful calls, including previews and pagination, against one network budget. UTC-aligned windows allow 15 per 10 seconds, 60 per minute, 600 per hour and 3000 per day. The longest applicable delay wins. Boundary bursts are possible. Counters are unlogged and can reset after a crash. A daily random salt scopes the pseudonym to a UTC day. Successful traffic retires old salts and removes up to 64 stale usage rows per call. During inactivity stale rows can remain until traffic resumes. The counters contain no search terms or raw addresses. Review provider logging separately.

At 450 ms, typing with a pause after every character can generate more than 15 calls in ten seconds. Within a tab the next automatic preview waits longer after 12 calls in ten seconds or 48 in a minute. Explicit submission bypasses this local delay. Eight settled edits plus Enter on the same input cost eight calls. Two people doing this simultaneously on one network can hit the burst limit. Shared mobile networks can also exhaust longer windows. Monitor aggregate throttling before broad rollout and tune for legitimate usage. Address changes grant independent quotas. Distributed requests and the cost of rejected calls remain risks.
