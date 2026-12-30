# Automated checks

The [GitHub Actions workflow](../.github/workflows/ci.yml) runs **Tester och offlinebygge** on pull requests targeting `main` and on pushes to `main`. A newer run for the same PR or branch cancels the previous run. The job uses Ubuntu 24.04, Node.js 24 and Google Chrome. It has read-only access to repository contents, uses no production secrets and does not deploy.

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

## Troubleshooting

Open **Checks** on the PR or [Actions](https://github.com/Tursut/Kryssklart/actions/workflows/ci.yml). Select the latest run for your commit and reproduce the first failing step locally. For installation errors, check the npm log and lockfile. For browser failures, check the last logged build and viewport, repeat the search manually and inspect the test's local file routing for new paths or file types.

Push the fix to the same branch. Review is still required after a passing run. Repository rules determine whether a failing check prevents a merge.

## Availability and search alerts

[Driftkontroll](../.github/workflows/health.yml) checks the public page, two known answers and the latest completed Pages deployment. A failed HTTP check is repeated once after 15 seconds. The schedule targets minutes 07, 22, 37 and 52 UTC. GitHub may delay or skip jobs and disables schedules after 60 days of inactivity in public repositories. Check run history weekly and after changing ownership. An outage of Actions itself requires an independent monitor.

The account responsible for the schedule should enable email for Actions under GitHub Settings → Notifications and select failed workflows only. Verify the routing address privately. Each failed run can generate mail, including repeated failures. Failure-only mode does not mail on recovery. Use Run workflow on main with the drill checkbox for one deliberate failure, then run normally. Verify actual receipt separately.

Inspect the failing step. For a Pages failure check the latest deployment and use the [release guide](deployment.md). For HTTP 429 inspect aggregate throttling before changing limits. For missing answers verify the last import. For timeouts or server errors check provider status and database capacity. Escalate persistent incidents to the owner privately and confirm a green run after mitigation.

No analytics client runs. Exclude Kryssklart-Health/1.0 from aggregate user reports, never from rate limits. Normal budget is 96 runs and 192 synthetic searches per day, up to twice the searches with retries. Review Actions usage and Supabase egress monthly. Public logs contain synthetic timings and status only, subject to repository retention. No artifacts or private database credentials are required. This probe cannot observe backup completion, user traffic or billing quotas.

## Private checks and alert delivery

The separate operations workflow accepts a boolean from the owner's private monitor. No metric values, identifiers, backup locations, raw logs or administrative credentials belong here. A failure is an instruction to inspect the private report. A successful signal means the monitor reported healthy. Never dispatch a successful signal manually during an incident. The scheduled watchdog checks for a completed dispatch in the preceding 26 hours daily at 09:43 UTC. A missing daily report should trigger the next watchdog run, subject to scheduler delays. Keep Actions enabled and review scheduled runs weekly.

For an incident, identify the affected service privately. Compare traffic with recent normal periods and exclude the synthetic agent. Inspect 429 rates separately from server errors. Confirm capacity and organization-wide usage against the provider billing dashboard before changing plans. For backup issues, preserve the last verified copy and consult the owner before changing retention or restoring data. Escalate unresolved incidents to the owner, check the next private report for recovery and verify a successful dispatch. Test the mail route with the drill input. Keep failure-only notifications enabled and expect repeat mail for repeated failed dispatches.

GitHub retains only generic workflow outcomes under repository retention settings. Disable the watchdog and private schedule together to stop checks. These jobs do not deploy, open issues or require external mail services.
