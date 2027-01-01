# Private search statistics (#35)

## Meaning of a search

For ordinary searches count accepted `outcome='ok'` events with `method not in ('deeplink','shared_link')`, including zero matches. The full match count comes from the first page before display limits. Compute coverage as searches with positive matches divided by completed searches. A match does not establish answer quality. Separate examples and answer clicks from typed demand. Distinct event IDs count deliveries, never people. A later intentional repeat counts again. Without linking identifiers it is impossible to tell how many people repeated a term.

A preview becomes eligible two seconds after display. Enter confirms immediately, including while the lookup is in flight. Opening another answer, requesting another page or pressing Nytt ord confirms the pending result. Editing or switching tabs cancels an unconfirmed candidate. A long pause can still count a fragment. Further pages never contribute additional events. Client response time excludes the extra wait before an empty clue preview. Aborted stale results are discarded. Failed first-page attempts are recorded separately without terms. Local cooldowns make no request.

Collection is automatic on the published site. Privacy signals, closing the page, outages and quota limits can cause undercounting. Untrusted clients can submit false observations. Never use this data for billing. The collector accepts at most 120 writes per minute and 10,000 per Stockholm day across clients, independently of search limits. Reassess storage before raising these budgets.

## Privacy and retention

The footer no longer describes automatic collection (#131). The client checks the production URL and privacy signals independently of the footer. Document the legal basis before deployment. DNT, GPC, local builds and offline files disable collection. Existing Mixpanel measurement and deliberate error reports remain separate.

The browser sends normalized text or letter patterns directly to Supabase. No personal-data filtering is applied. Free text can contain sensitive data. Treat even common phrases as private. No analytics IP, account, session or Mixpanel identifier is stored. Infrastructure providers may process network metadata independently. No result lists or technical identifiers should enter public logs.

- The owner alone reviews events. RLS and revoked table grants deny client access. Keep the schema out of the Data API schema list. Public clients only need the write RPC.
- Record receipt time on the server and group by Europe/Stockholm date. Letter patterns determine length and known count. Clues have no length constraint. The hourly purge starts expiry after 719 hours to allow one hour before 30 days. Monitor failed jobs.
- Keep text-free totals and daily term counts indefinitely. Each successful search increments a bucket for its Stockholm day, mode, normalized term, method, exact match count and versions in the same transaction. Even single searches persist. Aggregation does not anonymize free text. Review retention and storage growth regularly.
- For erasure, restrict access to the owner, confirm the scope privately and delete matching rows from both text-bearing tables in a transaction using bound parameters. Do not copy requests or terms into public issues. Text-free totals remain. Exclude the analytics schema from application backups, review provider retention and repeat purging and erasure before reopening any restored database.

## Daily trends

Run privately as owner. This example excludes built-in examples, answer clicks and search link openings. For longer periods, group by month or year and weight each bucket by its count as below. Keep query output private.

```sql
select day, kind, term, sum(searches) as searches,
       sum(case when matches=0 then searches else 0 end) as zero_hits,
       round(sum(matches * searches) / sum(searches), 2) as average_matches
from search_stats.search_terms_daily
where method in ('form','preview')
group by day, kind, term
order by day desc, searches desc;
```

## Installation and verification

1. Start with PostgreSQL 15+ and existing Supabase roles. Review the public contact, legal basis, sensitive-data risks, recipients, transfers, processor terms and retention before enabling. Verify backup exclusions and provider log settings.
2. Run `psql -X -v ON_ERROR_STOP=1 -f database/analytics/install.sql -f database/analytics/check.sql` **only** on the disposable CI fixture. Run `npm test` and `npm run test:browser`. Browser tests intercept requests with synthetic data. Compare a repeat across two dates and check errors, zero matches, denied reads and expiry.
3. For an authorized release take a private backup, install once as the database owner and apply schedule.sql with pg_cron available. Verify the job and successful execution via cron.job_run_details. Test a synthetic write on staging and confirm client reads fail. Check the real public route with the prior client. Use actual release labels by updating the engine and dictionary column defaults at each corresponding release. Baseline labels only describe this initial series.
4. Publish through the normal release procedure. Verify network payloads with and without browser privacy signals and confirm searches survive a failed delivery. No dashboard or public listing is included.
5. Roll back by reverting the client change and republishing, then revoke execution of both write functions from anon and authenticated to stop cached clients. Keep the purge scheduled until raw events expire and handle indefinite term retention separately. Do not drop existing statistics during rollback.

## Search link upgrade (#112)

The existing daily tables already group by method. A new search URL uses `deeplink` unless it carries the Dela marker, which uses `shared_link`. No new user or link identifiers are collected. A marker indicates how the URL was generated. Untagged URLs can come from bookmarks or the address bar. Filter both methods out of ordinary totals. Count link loads separately, for example by summing `searches` grouped by `day, method, outcome` in `search_stats.search_daily` with `method in ('deeplink','shared_link')`.

For an existing #35 installation, apply [112_links.sql](112_links.sql) as the database administrator before deploying the client. This transaction widens the method constraint and byte limit while preserving the recorder's owner and permissions. Fresh installations already include both changes. Old clients can continue sending their existing methods. An older collector silently discards the new methods.

On a disposable copy run [check.sql](check.sql) with empty statistics tables and verify both client roles. For rollback, revert the web client first and retain the compatible database extension so cached clients and historical rows still work. Do not remove prior link rows or reapply the narrower constraint to them.
