# Private review of incorrect answers (#72)

**Current notification path.** The private [morning automation](../../handbook/ci.md) checks pending reports. The SMTP job below is an alternative. Avoid duplicate reminders. Hourly expiry is independent of email delivery.

## Installation and verification

1. Start from the search service in [search/api.sql](../search/api.sql). Back up privately. Keep only the public schema exposed to the Data API. Review the [contract](../../contracts/README.md) and privacy settings before enabling submissions.
2. On a disposable UTF-8 PostgreSQL cluster follow the fixture, schema, sample, API and check sequence in [CI](../../.github/workflows/ci.yml). Run `psql -X -v ON_ERROR_STOP=1 -f database/reports/install.sql -f database/reports/check.sql` and `python3 database/reports/notify_test.py` with psycopg 3 on the local socket. The latter creates a synthetic report and captures SMTP in memory. Never run these tests against user data.
3. For an approved deployment, apply only [install.sql](install.sql) once as the existing schema owner. It adds two private tables and a write-only RPC. Existing searches do not change. Check that the gateway sets the final forwarded address as required by the search quota.
4. Configure a dedicated private job login with database connection permission, usage on schema `kryssklart` and execute on `kryssklart.report_digest()` only. Check it cannot read the tables. Use a protected libpq service file with TLS certificate verification, a password file and the service name in `PGSERVICE`. Set `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` and a single private `REPORT_OWNER` through the scheduler's secret store. Use an approved SMTP relay with implicit TLS on port 465. Keep secrets out of the repo and public CI.
5. Schedule [reports.py](../../monitoring/reports.py) daily at a fixed UTC time on a private host with Python 3 and psycopg 3. It purges old rows even if mail fails, then sends one reminder while pending reports exist. The email contains the count and a Supabase Table Editor link requiring owner sign-in. Verify the project reference in the script. Monitor exit status and missed runs privately. Run the job immediately on a missed schedule. For independent expiry enable Supabase Cron and schedule `select count(*) from kryssklart.report_digest()` hourly as the owner. Verify cleanup before release.
6. Before publishing the web client, submit a synthetic report in staging. Verify receipt, owner access via the link, denied anonymous reads, status changes and silence after review. Confirm the old client still searches. No email or production changes happen on PR merge.

## Triage

Open the private table as the owner and filter by pending status. Treat all text as untrusted. Group duplicates using the query below, then read the individual notes privately. Set status to `reviewed`, `corrected` or `dismissed` on selected IDs. Make any dictionary correction through the normal reviewed import. No report can update an answer.

```sql
select kind, term, choice, count(*) as copies, array_agg(id order by id) as ids
from kryssklart.reports where status='pending'
group by kind, term, choice order by copies desc;
```

## Privacy and retention (#65)

Only explicit submission sends the normalized clue or pattern, chosen answer and optional note to Supabase. The service records time and review status. Keep report contents out of GitHub, analytics, mail and logs. Review processor terms, access, transfers, logging, backup expiry, deletion requests and the Swedish contact notice with the owner before launch. Exclude these tables from dictionary exports. Reapply deletions after a restore.

Reports expire after 29 days at the next cleanup, allowing up to a day for the job. The separate daily network counter uses the search service's rotating salt, stores no address and has no report ID. Old counters expire on cleanup after UTC midnight. The reporting limit is ten valid lookup attempts per network per UTC day in addition to shared search limits. A lost confirmation can produce duplicate reports on retry.

## Rollback

Restore the previous Pages version. Revoke execute on both report submission functions from anon and authenticated to stop cached clients. Keep cleanup running until the queue expires. After owner review, retire the job and cron schedule, revoke its grants, then remove the public wrapper, private submission and digest functions and the two private tables in that order. Leave search objects intact.
