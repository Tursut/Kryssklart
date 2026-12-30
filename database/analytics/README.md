# Private search statistics (#35)

## Meaning of a search

Count accepted `outcome='ok'` events, including zero matches. The full match count comes from the first page before display limits. Compute coverage as searches with positive matches divided by completed searches. A match does not establish answer quality. Separate examples and answer clicks from typed demand. Distinct event IDs count deliveries, never people. A later intentional repeat counts again. Without linking identifiers it is impossible to tell how many people repeated a term.

A preview becomes eligible two seconds after display. Enter confirms immediately, including while the lookup is in flight. Opening another answer, requesting another page or pressing Nytt ord confirms the pending result. Editing or switching tabs cancels an unconfirmed candidate. A long pause can still count a fragment. Further pages never contribute additional events. Client response time excludes the extra wait before an empty clue preview. Aborted stale results are discarded. Failed first-page attempts are recorded separately without terms. Local cooldowns make no request.

The population is opt-in. Denied consent, privacy signals, closing the page, outages and quota limits can cause undercounting. Untrusted clients can submit false observations. Never use this data for billing. The collector accepts at most 120 writes per minute and 10,000 per Stockholm day across clients, independently of search limits. Reassess storage before raising these budgets.

## Privacy and retention

The proposed basis is freely given consent for voluntary search analysis (GDPR Art. 6(1)(a)). The unchecked footer choice applies to subsequent searches for this page visit only. Withdrawal clears the outstanding candidate. DNT, GPC, local builds and offline files disable collection. Existing Mixpanel measurement and deliberate error reports remain separate.

The browser sends normalized text or letter patterns directly to Supabase. No personal-data filtering is applied. Free text can contain sensitive data. Treat even common phrases as private. No analytics IP, account, session or Mixpanel identifier is stored. Infrastructure providers may process network metadata independently. No result lists or technical identifiers should enter public logs.

- The owner alone reviews events. RLS and revoked table grants deny client access. Keep the schema out of the Data API schema list. Public clients only need the write RPC.
- Record receipt time on the server and group by Europe/Stockholm date. Letter patterns determine length and known count. Clues have no length constraint. The hourly purge starts expiry after 719 hours to allow one hour before 30 days. Monitor failed jobs.
- Keep text-free daily counts and response-time sums indefinitely. Preserve the exact match distribution. Only the owner may promote a reviewed safe term using `select search_stats.retain_reviewed($1::uuid)` with a bound example ID. This retains completed days with at least five non-example occurrences in the same result and version group. Five events need not be five people. Groups expire 24 months from their search day.
- For erasure, restrict access to the owner, confirm the scope privately and delete matching rows from both text-bearing tables in a transaction using bound parameters. Do not copy requests or terms into public issues. Text-free totals remain. Exclude the analytics schema from application backups, review provider retention and repeat purging and erasure before reopening any restored database.

## Installation and verification

1. Start with PostgreSQL 15+ and existing Supabase roles. Review the public contact, legal basis, sensitive-data risks, recipients, transfers, processor terms and retention before enabling. Verify backup exclusions and provider log settings. No live collection is enabled with a blank `searchPrivacyContact`.
2. Run `psql -X -v ON_ERROR_STOP=1 -f database/analytics/install.sql -f database/analytics/check.sql` **only** on the disposable CI fixture. Run `npm test` and `npm run test:browser`. Browser tests intercept requests with synthetic data. Compare a repeat across two dates and check errors, zero matches, denied reads and expiry.
3. For an authorized release take a private backup, install once as the database owner and apply schedule.sql with pg_cron available. Verify the job and successful execution via cron.job_run_details. Test a synthetic write on staging and confirm client reads fail. Check the real public route with the prior client. Use actual release labels by updating the engine and dictionary column defaults at each corresponding release. Baseline labels only describe this initial series.
4. Set the approved contact address in web/public/site-config.js after these checks. Publish through the normal release procedure. Verify network payloads with opt-in on and off and confirm searches survive a failed delivery. No dashboard or public listing is included.
5. Roll back by clearing the address and republishing, then revoke execution of both write functions from anon and authenticated to stop cached clients. Keep the purge scheduled until all retained text expires. Do not drop existing statistics during rollback.
