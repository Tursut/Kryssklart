# Private puzzle imports

This additive migration requires PostgreSQL 15+ and Supabase roles. It creates a new, unexposed schema owned by the migration role. It never writes to the word list or the public API. The initial word-list installer does not run this migration. Apply [001_private.sql](001_private.sql) once per new environment as a transactional migration. Record the migration in the target environment's migration history. Do not rerun it on a provisioned project.

## Test in isolation

Start a disposable local database and configure libpq for it. Never set the test guard for production. The [CI job](../../.github/workflows/observations.yml) creates a disposable cluster, including the three roles. Create roles only on a fresh instance where they do not already exist. Run from the repository root with Python 3.11+.

```sh
python3 -m venv ../import-env
. ../import-env/bin/activate
python -m pip install -r ingestion/batches/requirements.txt
psql -X -v ON_ERROR_STOP=1 -c 'create role anon; create role authenticated; create role service_role;'
psql -X -v ON_ERROR_STOP=1 -1 -f database/observations/001_private.sql
python -m unittest discover -s ingestion/batches -v
PUZZLE_TEST_DATABASE=isolated python database/observations/test_import.py -v
```

All eight tables have RLS enabled, with no client policies. The schema, tables, sequences and functions deny access to public clients and the service role. Both views use caller permissions. The import function uses invoker privileges. Use a trusted database owner connection outside the app. Never add this schema to the Data API.

## Process a delivery

The input is one or more local extraction directories from the [v1 format](../../contracts/README.md), each containing report.json, evidence.jsonl, observations.jsonl and skipped.jsonl. Keep these files and original PDFs outside Git. Record source, edition, permissions and provenance privately. Compare the PDF digest in the report to the original before importing.

```sh
python ingestion/batches/load.py ../private/issue-01 ../private/issue-02
```

The default command validates all inputs locally. Inspect failures privately, isolate the affected directory and retry. Missing evidence, duplicate positions, invalid lengths, noncanonical keys, mixed parser versions and pre-approved rows fail closed. For large deliveries, split into manageable groups of complete editions. After confirming the target, restore plan and authorization, use the same arguments with the write flag and check the counts.

```sh
python ingestion/batches/load.py --commit ../private/issue-01 ../private/issue-02
psql -X -v ON_ERROR_STOP=1 -f database/observations/status.sql
psql -X -v ON_ERROR_STOP=1 -f database/observations/possible_duplicates.sql
```

The complete validated payload is staged in memory. PostgreSQL serializes identity matching and commits all rows together. The batch digest makes replay after interruption safe. An identical delivery adds zero readings. The ledger records expected rows and new readings. The difference is the number of already represented rows. Skipped counts include unsupported grids as well as cells. Preserve the private reports for their reasons.

Source and local puzzle IDs must stay stable. Exact grid fingerprints compare sorted slots, normalized clues and answers across editions. Grids with fewer than three observations also need matching source and ID. A changed reading at an existing position creates a conflict and blocks export until adjudicated. Conflicting grid identities abort the transaction. Review [possible duplicates](possible_duplicates.sql) before approving anything. The overlap query is a heuristic. Different scans, missing cells and repagination can defeat automatic matching.

## Review and rollback

Use the original document, evidence and slot to review each candidate. Keep evaluation-only material out of exports. Append a decision to puzzle_import.reviews with observation_id, reviewer and decision (pending, verified or rejected). Separately record the latest rights in puzzle_import.permissions with document_id, rights (unknown, restricted or public_index) and a documented basis. Default rights are unknown. Never infer permission from a successful import. The most recent decision by ID wins. The eligible_pairs view requires a verified, complete 1–10 letter answer, an active permitted source and no unresolved conflict. Frequencies count distinct puzzles.

To withdraw a batch, set a psql variable named batch to the exact digest from the private ledger. Confirm the target database and affected counts first. Run in an owner session with ON_ERROR_STOP enabled.

```sql
begin;
update puzzle_import.batches set withdrawn_at = now()
where batch_id = :'batch' and withdrawn_at is null
returning batch_id, expected_rows;
```

Check the returned row and rerun the status query within the transaction. Commit only the intended change, otherwise roll back. Withdrawal removes that batch's contribution from active views while retaining evidence, shared readings and history. Restoring it requires an explicit reviewed update setting withdrawn_at to null. A static export already released needs regeneration and a separate release to reflect withdrawal. For a failed migration, roll back its transaction. After a successful migration, disable new imports and withdraw affected batches while correcting the schema through a reviewed follow-up. Never drop populated tables for rollback.
