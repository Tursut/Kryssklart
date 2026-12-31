# A first change without chat history

[Owner tour in Swedish](sa-fungerar-kryssklart.html) · [Database map](database-map.md) · [Working agreement](../CONTRIBUTING.md) · [Test recipes](testing.md)

Kryssklart helps a Swedish crossword solver find plausible answers. The main product decision is to keep clue search and pattern search independent. Someone with an empty grid can use a phrase alone. Someone with only crossing letters can use a pattern alone. Answer selection moves back to clue mode. Preserve both paths.

## First ten minutes

1. Read [root rules](../AGENTS.md), then the nearest area rules. From a clean checkout run `git status -sb`, `git remote -v`, `gh api user --jq .login`. Check fetch and push against Tursut/Kryssklart and the personal Tursut identity before GitHub writes. Check the issue, discussion and open PRs, then record scope and branch in the issue. Keep concurrent worktrees separate.
2. Follow [quick start](../README.md#quick-start). Use Node 24 for parity with current tooling. Run `npm test` before editing. For browser tests run `npm ci --ignore-scripts`, install Chromium as in [CI](../.github/workflows/ci.yml) and run `npm run test:browser`. A local UI can contact live Supabase. Use the intercepted browser checks for submissions.
3. Identify the owner below and read the [contracts](../contracts/README.md) at the boundary. Reproduce with synthetic data. Never copy a production database, raw puzzle, complaint, search text or credential into fixtures or a public issue.
4. Review the diff, test both successful and failing cases and link the PR to the issue. A green merge tests code. Verify the Pages tree, database version and private automation independently before claiming a live change.

## Pick the shortest route

Paths below start at repository root.

| Task | Read or edit first | Prove it |
| --- | --- | --- |
| Layout, labels or accessibility | [web rules](../web/AGENTS.md), web/public/index.html, style.css, cells.js | web/checks/browser.mjs at 360 and 1280 px, keyboard, reduced motion and offline shell |
| Typing, switching tabs or retry | web/public/app.js → runSearch, match.js, search.js | web/test/search.test.js, match.test.js, browser tests with slow responses |
| Ranking or pagination | [database rules](../database/AGENTS.md), database/search/api.sql, 03-sok.sql, observations/002_clue_lookup.sql | [synthetic SQL sequence](../.github/workflows/ci.yml) on disposable PostgreSQL only. Test a boundary page, tie, duplicate and 429. |
| New sources or inflections | [ingestion rules](../ingestion/AGENTS.md), [source register](data-sources.md), ingestion/words, fraser, fakta, database/search/export.mjs | python3 ingestion/test_export_reviewed.py, ingestion/words/test_inflections.py in CI environment, npm run test:private only with approved inputs |
| Statistics | web/public/observations.js, metrics.js, database/analytics/install.sql | node --test web/test/observations.test.js web/test/metrics.test.js, web/checks/observations.mjs and statistics.mjs, database/analytics/check.sql |
| Incorrect answer | web/public/report.js, database/reports/install.sql | Mock rejection, retry, close, reopen and success. Run database/reports/check.sql on disposable fixtures. |
| Failed scheduled run | [CI guide](ci.md), .github/workflows/health.yml, operations.yml, monitoring/health.py | python3 -B -m unittest discover -s monitoring, then inspect actual run type and timestamp |
| Release | publish.mjs, web/pages.mjs, web/release.mjs, web/standalone.mjs | [Deployment and rollback](deployment.md). Compare the Pages deployment SHA with main. Verify the intended unlisted or public mode. |

## Worked change · adjusting a preview

Start with the invariant **one settled search may need several requests but should count once**.

- In [app.js](../web/public/app.js), a normalized clue of at least two characters or a pattern with a known letter can schedule a preview. [previewDelay](../web/public/search.js) starts at 450 ms and stretches after 12 calls in ten seconds or 48 in a minute. This leaves room for Enter. A zero-hit clue preview waits another 450 ms before showing an empty state to avoid flicker.
- Enter can confirm the pending or displayed result. Editing cancels pending work. An AbortController stops the old request and a request identity check prevents late completion from replacing newer results. Preserve both safeguards. Test by making the first request finish last. For a sample without known letters, explicitly submit the length.
- [Database routing and ranking](database-map.md) are authoritative. All search modes, previews and further pages spend the same [network budget](../database/search/README.md#search-limits-upgrade-63). Windows are UTC-aligned. Caps are 15/10 seconds, 60/minute, 600/hour and 3,000/day. A 429 pauses requests across modes. Shared networks can affect unrelated solvers.
- [Observations](../web/public/observations.js) give a successful preview two seconds after display. Confirmation, pagination, reset or following an answer can commit it earlier. Editing or changing mode can cancel it. Ignore later pages for statistics. Separate failed attempts from valid zeroes. Recheck that a failed statistics request never blocks the result.
- Distinguish the three clocks. The preview delay controls network traffic, the settlement timer counts intent, and the server quota limits requests. Changing any one requires checking the others. Simulate rapid typing, slow typing, Enter before and after results, pagination, a stale response and a blocked analytics endpoint.

## Which data crosses which boundary?

| Action | Destination and reason | Important boundary |
| --- | --- | --- |
| Ordinary lookup | Supabase search RPC receives a clue digest or a pattern and page offset | A digest is repeatable. Network quotas use a separate daily pseudonym. |
| Settled result | Supabase observe_search receives normalized text or pattern, method, count, timing and one delivery ID | Raw events expire within 30 days under the hourly schedule. Daily term groups persist indefinitely even for one search. Free text can contain personal data. See [erasure](../database/analytics/README.md). |
| UI event | [Mixpanel EU](../AGENTS.md#measurement-plan) measures explicit interactions | No words, raw errors or result lists. A page-local ID is separate from the statistics event ID. Automatic previews stay out of this funnel. |
| Voluntary correction | [Report queue](../database/reports/README.md) receives the selected word, query and optional comment | Private review, up to 30 days. The server repeats the lookup at the supplied offset and checks membership. This consumes search quota and uses a separate ten-attempt daily report limit. A report never changes search results directly. |

The two analytics paths respect browser privacy signals and production host checks. Delivery is best effort. Dropped events, examples and repeated searches make these counts unsuitable as unique visitor counts. A lookup can succeed without either analytics path.

## From source material to a release

- Collect only approved inputs. Store private snapshots outside Git. Keep provenance, license scope, original spelling and normalized forms separate. [SALDO and Flex](../ingestion/words/README.md) supply words and frequency. Synlex supplies synonyms. Editorial phrases and factual relationships take precedence over broader definition fallbacks during [export](../database/search/export.mjs). Inflections need corroboration. A generated form can change meaning.
- Treat extracted puzzle readings as proposals under the [observation contract](../contracts/clue-observation.v1.schema.json). Check evidence, conflicts, latest review and rights. Withdrawal must remove unsupported readings from consideration. A parser cannot publish directly. Use [the database map](database-map.md) for lookup eligibility. Do not equate public_lookup with public_index.
- [Private regression scripts](../web/regression/) exercise editorial inputs. database/clues.js and collection.js support earlier or private data paths. The current public browser asks Supabase. Never restore downloadable dictionaries from an older branch. Homepage counts are [refreshed separately](../database/README.md#refresh-the-homepage-counts).
- Edit source assets in web/public. Regenerate the vendored Mixpanel bundle only with the pinned lockfile and `npm run bundle-mixpanel`. Preserve font and vendor licenses. The standalone shell is generated with `node web/standalone.mjs`. Its scripts are assembled explicitly. A new module must work both as a browser import and inside the shell. The Swedish owner guide is separate, self-contained and never part of the website deployment.

## If an alert arrives

1. Find the workflow, run time, trigger and revision. For health.yml distinguish a drill from a failed asset or search check. Check the two sample paths in [the database map](database-map.md). Never infer that a connection failure is an empty dictionary.
2. For operations.yml distinguish a dispatched private verdict from the scheduled check for a completed dispatch. A red verdict can coexist with a green watchdog. Consult the private run and dated Drive copy. A matching file alone cannot prove restoration.
3. For missing mail, first distinguish no pending reports from automation failure. The owner's [06:00 Stockholm schedule](ci.md) includes a private mail check. The SMTP script is an alternative implementation. Do not schedule both. Confirm delivery privately without posting messages or addresses in GitHub.
4. Preserve the last known good copy, avoid production writes and document the sanitized outcome. Follow [rollback](deployment.md) only within an authorized release. Never force-push Pages or use a legacy release with embedded source data.

## Why old instructions differ

These links record decisions and implementation evidence. Check the actual branch before reusing a historic procedure.

| Evidence | Decision that still matters |
| --- | --- |
| [#9](https://github.com/Tursut/Kryssklart/issues/9), [#13](https://github.com/Tursut/Kryssklart/issues/13) | Separate owners for ingestion, database and web. Keep shared formats in contracts. |
| [#23](https://github.com/Tursut/Kryssklart/issues/23), [#28](https://github.com/Tursut/Kryssklart/issues/28) | Independent search tabs replaced the combined form. Preserve direct answer navigation and length grouping. |
| [#56](https://github.com/Tursut/Kryssklart/issues/56), [#71](https://github.com/Tursut/Kryssklart/pull/71) | Server-side paging and dictionary-free rollback replaced client datasets. |
| [#68](https://github.com/Tursut/Kryssklart/pull/68), [#70](https://github.com/Tursut/Kryssklart/pull/70) | Expand inflections conservatively and test negative examples. |
| [#77](https://github.com/Tursut/Kryssklart/pull/77), [#80](https://github.com/Tursut/Kryssklart/pull/80) | The adjustable timer was temporary. A fixed minimum plus backoff protects interactive typing. |
| [#88](https://github.com/Tursut/Kryssklart/pull/88) → [#89](https://github.com/Tursut/Kryssklart/pull/89) → [#90](https://github.com/Tursut/Kryssklart/pull/90) | Automatic statistics superseded the opt-in prototype. Long-term daily groups allow comparisons after raw expiry. Privacy review remains a separate concern. |
| [#72](https://github.com/Tursut/Kryssklart/issues/72), [#97](https://github.com/Tursut/Kryssklart/issues/97) | The modal focuses a heading to avoid opening a mobile picker. Test cached assets as well as clean loads. |
| [#95](https://github.com/Tursut/Kryssklart/issues/95), [#100](https://github.com/Tursut/Kryssklart/pull/100) | The 06:00 run replaced separate 02:00 and 08:00 runs. Verify unattended delivery independently. |

Snapshot at 0108573. The web tree matched Pages f9733dd at review. Production metadata was checked separately from source. [Parser PR 16](https://github.com/Tursut/Kryssklart/pull/16), [import PR 19](https://github.com/Tursut/Kryssklart/pull/19) and [cached dialog PR 99](https://github.com/Tursut/Kryssklart/pull/99) were open at review. Never assume a closed planning issue proves every related PR shipped. Security work [#66](https://github.com/Tursut/Kryssklart/issues/66) and [#67](https://github.com/Tursut/Kryssklart/issues/67) and discovery work [#54](https://github.com/Tursut/Kryssklart/issues/54) and [#55](https://github.com/Tursut/Kryssklart/issues/55) remained open. If a motivation cannot be traced, label it unknown and record the next decision in [the decision log](decisions/README.md).
