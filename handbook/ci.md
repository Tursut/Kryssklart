# Automated checks

The [GitHub Actions workflow](../.github/workflows/ci.yml) runs **Tester och offlinebygge** on pull requests targeting `main` and on pushes to `main`. A newer run for the same PR or branch cancels the previous run. The job uses Ubuntu 24.04, Node.js 24 and Google Chrome. It has read-only access to repository contents, uses no production secrets and does not deploy.

The separate **Synthetic PDF extraction** job installs the pinned Python dependency in a temporary environment and runs the [BonCross tests](../ingestion/boncross/README.md#test). It needs no external puzzles.

The [Cloudflare Pages build](deployment.md) runs separately on main. Verify its check on the merged commit and compare the deployed X-Kryssklart-Revision header with main.

## Reproduce the checks locally

Use Node.js 24, npm and Google Chrome. Run these commands from the repository root. The first two steps work without installing packages.

```sh
npm test
# Private inputs only: npm run test:private
npm ci --ignore-scripts --no-audit --no-fund
npm run test:browser
```

`npm ci` replaces the packages in `node_modules/`. The last command builds `Kryssklart.html` and runs the [browser checks](../web/checks/browser.mjs). To use a local Chromium executable on Linux, run `CHROME_PATH=/usr/bin/chromium npm run test:browser`.

## What a passing run means

1. The Node.js tests passed.
2. The dictionary check found the indexed clues and validated their keys and answers. The word count alone says nothing about accuracy.
3. The offline build succeeded. Playwright tested the local web files under `/Kryssklart/` and the generated HTML at widths of 360 and 1280 pixels. Offline search must show a connection notice. In the web build an unrestricted **Gås runt i Mekka** search must return KABA. Tests cover grouped clue answers, screen reader feedback, ranking without visible counts, click-through from either tab, resize motion, reduced motion and long-word pagination. The layout must fit the screen. **Nytt ord** must clear the clue and restore five empty cells. The test rejects external requests.

CI also imports synthetic fixtures into disposable PostgreSQL and checks role access, ranking and quotas. The browser checks use synthetic data and intercepted requests. They simulate the production origin to verify the EU endpoint, fixed dimensions, a fresh identity on reload and search with the SDK blocked. Verify database permissions, production releases and analytics delivery separately when your change affects them.

The [browser policy checks](../web/checks/pages.mjs) apply the generated Pages HTML and headers to intercepted responses. Chromium must block an inline script, framing, an unrelated connection and both analytics destinations in the unlisted build. It must allow attribution links without a referrer. The search and analytics checks fail on unexpected CSP violations and exercise DNT and GPC separately. These tests do not contact the services or verify Cloudflare configuration. Follow the [deployment checks](deployment.md#browser-security-checks-67) after an authorized release.

## Troubleshooting

Open **Checks** on the PR or [Actions](https://github.com/Tursut/Kryssklart/actions/workflows/ci.yml). Select the latest run for your commit and reproduce the first failing step locally. For installation errors, check the npm log and lockfile. For browser failures, check the last logged build and viewport, repeat the search manually and inspect the test's local file routing for new paths or file types.

Push the fix to the same branch. Review is still required after a passing run. Repository rules determine whether a failing check prevents a merge.

## Availability and search alerts

[Driftkontroll](../.github/workflows/health.yml) checks the website and two known Supabase answers every 15 minutes. A failed check is repeated once after 15 seconds. The monitor allows ten minutes for a new main revision to reach Pages. During this interval, compare the live `X-Kryssklart-Revision` with main manually.

**Public mode** uses `PUBLIC_SITE = True` in [health.py](../monitoring/health.py). It requests only the homepage and app.js on https://kryssklart.se/ for the website checks. Both must return HTTP 200, the expected content types, consistent revisions and no-referrer. The homepage must have both search forms and the canonical URL. A noindex directive fails the check. The monitor ignores the unlisted path in public mode.

**Unlisted mode** is for [rollback](deployment.md#roll-back-the-website). Restore `PUBLIC_SITE = False` in a reviewed commit coordinated with the Pages settings. The root must return 404. The unlisted page and app.js must return 200. All responses must carry noindex, no-referrer and the main revision.

1. For unlisted checks, keep the same 43-character path segment as the Pages Production secret in GitHub Settings → Secrets and variables → Actions → Repository secrets → `KRYSSKLART_PREVIEW_PATH`. Keep it out of issues, logs, variables and workflow inputs. A missing secret causes a warning and skips the unlisted page and script. An invalid configured value fails the check.
2. With the Pages custom domain and HTTPS certificate verified, set the Actions repository variable `KRYSSKLART_CHECK_APEX` to `true` for unlisted checks on both the apex and pages.dev. The monitor sends the path only to fixed HTTPS hosts and refuses redirects.

After each switch, run the workflow manually on main with the drill box **unchecked** and verify all probes. Check the next scheduled run too.

GitHub may delay or skip jobs and disables schedules after 60 days of inactivity in public repositories. Check run history weekly and after changing ownership. An outage of Actions itself requires an independent monitor.

The account responsible for the schedule should enable email for Actions under GitHub Settings → Notifications and select failed workflows only. Verify the routing address privately. Each failed run can generate mail, including repeated failures. Failure-only mode does not mail on recovery. Use Run workflow on main with the drill checkbox for one deliberate failure, then run normally. Verify actual receipt separately.

Inspect the failing step. For a Pages failure check the latest deployment and use the [release guide](deployment.md). For HTTP 429 inspect aggregate throttling before changing limits. For missing answers verify the last import. For timeouts or server errors check provider status and database capacity. Escalate persistent incidents to the owner privately and confirm a green run after mitigation.

No analytics client runs. Exclude Kryssklart-Health/1.0 from aggregate user reports, never from rate limits. Normal budget is 96 runs and 192 synthetic searches per day, up to twice the searches with retries. Review Actions usage and Supabase egress monthly. Public logs contain synthetic timings and status only, subject to repository retention. No artifacts or private database credentials are required. This probe cannot observe backup completion, user traffic or billing quotas.

## Private checks and alert delivery

The separate operations workflow accepts a boolean from the owner's private monitor. No metric values, identifiers, backup locations, raw logs or administrative credentials belong here. A failure is an instruction to inspect the private report. A successful signal means the monitor reported healthy. Never dispatch a successful signal manually during an incident. The scheduled watchdog checks for a completed dispatch since 06:00 Stockholm time on the same day at 07:00 Stockholm time. A missing daily report should trigger the next watchdog run, subject to scheduler delays. Keep Actions enabled and review scheduled runs weekly.

For an incident, identify the affected service privately. Compare traffic with recent normal periods and exclude the synthetic agent. Inspect 429 rates separately from server errors. Confirm capacity and organization-wide usage against the provider billing dashboard before changing plans. For backup issues, preserve the last verified copy and consult the owner before changing retention or restoring data. Escalate unresolved incidents to the owner, check the next private report for recovery and verify a successful dispatch. Test the mail route with the drill input. Keep failure-only notifications enabled and expect repeat mail for repeated failed dispatches.

GitHub retains only generic workflow outcomes under repository retention settings. To retire monitoring, remove the reporting step from the private morning task and disable the watchdog together. Preserve the backup schedule. These jobs do not deploy, open issues or require external mail services.

## Monitoring history and handover (#64)

On 2026-12-30 we chose GitHub Actions failure notifications for the first release. The owner confirmed email delivery. A failed drill is expected. Check which step failed before treating a red run as a service incident.

| Change | Evidence |
| --- | --- |
| [#81](https://github.com/Tursut/Kryssklart/pull/81) added the public probes | [Simulated failure](https://github.com/Tursut/Kryssklart/actions/runs/52692097715) followed by a [successful live check](https://github.com/Tursut/Kryssklart/actions/runs/52692141470) |
| [#82](https://github.com/Tursut/Kryssklart/pull/82) added the [private signal receiver](../.github/workflows/operations.yml) | [The drill](https://github.com/Tursut/Kryssklart/actions/runs/52693157471) triggered a failure email. It skipped the private checks. |
| [#83](https://github.com/Tursut/Kryssklart/pull/83) aligned the watchdog with daily reporting | The earlier three-hour interval would have alerted between normal daily reports. The watchdog now checks once a day. |

### What runs outside GitHub

The owner added the private review to the existing ChatGPT backup task. Times below use Europe/Stockholm. A fresh clone alone cannot recreate this task.

- **06:00** — One daily start. Independently check for pending reports (#72) and email the owner only when needed. Create the encrypted backup.
- **After the backup attempt** — Independently verify the Drive copy, date, checksum metadata, size, sharing, source archive and program checksum. On the first day of each month, test an isolated restore after verification. Require explicit evidence of success.
- **During the same morning review** — The job examines 24 hours of aggregate search traffic in 15-minute intervals, including throttling, server errors and response latency. It samples database size and connections. It sends a single alert flag to GitHub. Keep the underlying report private.
- **07:00** — GitHub checks for the morning signal. A late start or a run exceeding the one-hour allowance may trigger an alert. Check private results before retrying.
- **Continuous checks** — The public probe runs every quarter hour including 06:00. Both Supabase expiry jobs stay hourly at minute 17 to preserve retention limits. GitHub may delay scheduled runs.



A missing copy during an early check prompted a follow-up at the morning review. Verify the dated file and the job result separately before deciding whether a backup failed. Keep incident details in the private record.

### What still needs verification

At handover, [#64](https://github.com/Tursut/Kryssklart/issues/64) remained open for two checks.

1. Match the first unattended morning report to its dispatch and verify recovery after an alert. The watchdog accepts both failed and successful dispatches, including drills. A green scheduled watchdog alone proves neither backup success nor successful delivery of the morning report. A drill can mask a missing dispatch for that morning.
2. Compare the traffic estimate against Supabase Usage. The review multiplies observed daily response lengths by 30. Some responses lack lengths and other projects can consume the same allowance. Check the billing period and organization totals before drawing conclusions about available quota.
