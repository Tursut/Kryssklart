# Restricted routine owners (#66)

[Database map](../../handbook/database-map.md) · [Search upgrade](../search/README.md) · [Testing](../../handbook/testing.md)

This is a one-time migration for the post-#101 installation. A merge does not apply it to a hosted database. Keep the actual role inventory, project settings, ACL snapshots and test records private.

## Access contract

| Actor | Required operations | Boundary |
| --- | --- | --- |
| anon and authenticated | Execute the five public invoker RPCs and the corresponding bounded entry points | No direct table, view, sequence, import, cleanup or unrestricted search access |
| Lookup owner | Read word lists and selected editorial columns, maintain the shared request counters | No raw extraction trace, report queue or statistical history |
| Report owner | Recheck a bounded page, read the daily salt, maintain report attempts and insert a report | No read access to report text or direct dictionary access |
| Digest owner | Count pending reports and expire old reports and attempts | Reads only status, timestamps and day IDs. RLS also constrains deletion by age. |
| Statistics owner | Insert events, read rows stamped in the same statement for RETURNING, maintain budget and daily counters | No raw history deletion, report data or dictionary access. PostgreSQL upserts need SELECT on conflict keys as well as counter columns. |
| Trusted operator | Apply DDL, ingest reviewed materials, withdraw permissions, run expiry, manage backups | Keep credentials and administrative roles out of clients. No service key required. |

The four runtime owners have no login, inheritance, role management or RLS bypass. Only the installing owner receives membership. Temporary schema CREATE rights end within the transaction. Existing public invoker functions retain signatures and grants. The two inner lookup helpers now run as their caller. Their client execute privileges must remain revoked. Keep legacy kryssklart_ledtrad while cached clients are supported. It uses the same quota and a twelve-answer bound. Retire only after usage evidence and a compatibility window. The old quota table is retained for rollback.

## Before changing a hosted project

1. Verify project, restorable backup, UTF-8 PostgreSQL 17 and a common owner with CREATEROLE and authority to transfer routines. Confirm the full private import schema, 002_clue_lookup, current search API, reports and analytics are present. Never install a fixture outside an empty test cluster.
2. In Data API settings verify that only public is exposed among these four schemas. PostgreSQL schema USAGE enables invoker delegation and does not imply HTTP exposure. Hosted gateway configuration may be external to pg_settings. Verify the public surface independently.
3. Privately inventory pg_roles, pg_auth_members, pg_namespace, pg_class, pg_policy, pg_proc, pg_default_acl and effective table, column, sequence and routine privileges. Check memberships, PUBLIC, service roles and search paths. Require enabled RLS for private tables and no client DDL or data access. Stop if unexpected grants, policies, security modes or ownership exist.
4. New functions normally inherit PUBLIC execute. Hosted public-schema defaults may add explicit grants too. Use one transaction to create each object, revoke PUBLIC and API roles, enable RLS where applicable and grant only intended permissions before commit. Test as actual callers. A schema-local default revoke cannot cancel global defaults. This migration avoids changing the project owner's defaults across unrelated schemas. Never create objects as the new runtime roles.
5. On a private rehearsal copy, verify a synthetic import, replay, rights withdrawal, both search modes and rollback. Preserve role definitions separately for disaster recovery. Roles are cluster-wide. A single-database dump may omit them. Ensure restores recreate restricted owners before restoring ACLs and policies.

## Disposable checks and release

Run the [CI sequence](../../.github/workflows/ci.yml) in order. The original search tests use a ranking stub. [fixture.sql](fixture.sql) replaces it with a minimal editorial schema before installing the real reviewed lookup and reapplying the bounded API. [test_lookup.sql](../observations/test_lookup.sql) inserts synthetic evidence and verifies conflicts, withdrawn rights and batches. The full private importer is outside main. Rehearse it separately. The original analytics test changes the timestamp default to simulate historical writes, so run it before hardening. [check.sql](check.sql) tests current writes, aggregation and owner-driven ageing under the new policies. Repeat the access checks after rollback and reinstallation.

For an authorized release apply only [install.sql](install.sql) using the existing owner and stop on error. Test the public current and cached APIs and verify scheduled cleanup, monitoring and owner-only access. Keep live visitor data out of tests. Verify page limits, 429 behavior and ingestion on an isolated copy. Capture sanitized results. Recheck privileges after any subsequent function replacement.

To reverse this migration run [rollback.sql](rollback.sql) as the same owner after confirming no later changes depend on these roles. It restores the original owners and the two earlier definer modes, removes only named policies and runtime grants and drops the four dedicated roles without CASCADE. Unexpected dependencies abort the transaction. Retest both clients, review and cleanup. Avoid restoring data or granting broad client rights to fix a permissions failure.
