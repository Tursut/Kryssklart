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
2. Exercise anon and authenticated via PostgREST. Confirm denied table reads and direct internal lookups. Confirm the trusted gateway appends the client address as the final X-Forwarded-For value and strips spoofed suffixes. Verify two networks receive independent quotas. **Block rollout if this is false** and configure the trusted hop or enforce limits at the gateway. Missing headers share a fallback bucket. Rate limits allow 90 successful calls per minute across both modes and the cached endpoint per hashed slot. Shared networks and hash collisions can share a quota. Test HTTP 429 and recovery. Distributed collection remains possible.
3. After approval, repeat the reviewed database migration on the confirmed project. Smoke-test both client versions before publishing Pages. Verify the old asset URLs return 404 after cache expiry, inspect network traffic and check standalone behavior offline. Review release attachments and public forks separately. Previously published Git objects, cached files and downloaded copies cannot be recalled by this change.
4. For rollback before Pages release, leave the old client on the compatible API. For a data regression reload the prior validated snapshot. For a client regression pause search or deploy a corrected dictionary-free client. Restoring legacy Pages would expose full dictionaries again. Restore the private database backup only after coordinated rollback of dependent clients and review of intervening writes.
