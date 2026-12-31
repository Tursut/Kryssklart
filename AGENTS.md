# Working on Kryssklart

Start with the [task-to-file guide and decision history](handbook/first-change.md) and [verified database map](handbook/database-map.md). The [Swedish owner tour](handbook/sa-fungerar-kryssklart.html) is a reader-facing language exception. Keep it self-contained outside web/public.

Read the [contribution workflow](CONTRIBUTING.md) and the relevant [GitHub issue](https://github.com/Tursut/Kryssklart/issues). Use the personal account **Tursut** for this repository. Verify the account and both remote URLs before writing to GitHub. Never use the company account.

**Write all project documentation in English.** This includes README files, agent instructions, technical decisions, test guides and GitHub templates. Keep the product UI, crossword content and literal examples of user input in Swedish. Preserve source titles, identifiers and required license notices.

## Before editing

1. Check `git status -sb`, the branch, recent issue comments and open PRs. Preserve other contributors' work. Use a separate branch and working directory per concurrent task.
2. Record the owner or session, branch, affected files and scope in the issue. Search for duplicates before opening an issue. If GitHub is unavailable, prepare the issue locally and record the pending steps.
3. Read the relevant guides below. For changes spanning multiple areas, read the [shared contracts](contracts/README.md) and agree on the data format, test cases and owner of shared files before working in parallel.

| Scope | Additional instructions |
| --- | --- |
| `web/`, web features and offline build | [Web rules](web/AGENTS.md) and [web guide](web/README.md) |
| SQL, imports and permissions | [Database rules](database/AGENTS.md) |
| `ingestion/`, sources, parsers and generated dictionaries | [Ingestion rules](ingestion/AGENTS.md) and [source register](handbook/data-sources.md) |
| Releases and rollback | [Deployment guide](handbook/deployment.md) |

## Before handing off

- Run `npm test` and the [checks for your changes](handbook/testing.md). Report what ran and any gaps. Update documentation, examples and tests with the code.
- Review the diff. Keep private material out of Git, issues, logs and screenshots. Only public website assets belong in `web/public/`.
- Link the PR to its issue. If interrupted, record the branch, commit, test results, blockers and next action in the issue. Distinguish proposals from implemented features.
- Keep production operations separate. Only publish or change production data when the task covers that specific release.

## Mixpanel

Read the measurement plan before adding an event. Verify that it serves a product analytics need. The new production client sends events only from https://kryssklart.se/ and keeps unlisted paths and pages.dev out of analytics. The owner selected measurement without a consent dialog. Minimize data, respect Do Not Track and Global Privacy Control, and review privacy implications when making changes. This choice is not a legal assessment.

### Initialization

- `web/public/site-config.js` holds a public project token, the production URL and the EU endpoint. Never add an API secret.
- `web/public/app.js` loads `web/public/metrics.js` asynchronously. Reuse `track` and the existing instance. Search must work if a blocker or service failure prevents analytics.
- `web/public/metrics.js` checks the host, path and privacy signals before loading the core of `mixpanel-browser` 2.88.0 from `web/public/vendor/mixpanel.js`. When upgrading the SDK, run `npm ci` and `npm run bundle-mixpanel`. Never edit the generated bundle manually.
- Keep autocapture, session recording, IP geolocation, persistent queues and persistent identifiers disabled. Local and offline builds must send no analytics.

### Identity

The app has no accounts. Do not call `identify`, create profiles or call `reset` for **Nytt ord**. A random ID lives in memory for one page load. Return visits cannot be linked through it. If login is introduced, design identity handling separately with a stable internal ID after verified sign-in and a reset on sign-out or account changes.

### Measurement plan

All calls originate in `web/public/app.js`. Every event has `platform=web`. Search fields include `search_mode` (clue or letters), `search_source` (form, example, answer, preview, deeplink or shared_link), integer `word_length` and `known_letter_count` and boolean `is_example`. Clue searches have no length or letter constraints, so both integers are zero. Keep the aggregate `result_count` for searches even when the UI hides it. Automatic letter previews emit no events. Explicit pagination after a preview uses source preview. A click on a result submits a new clue with source answer. Never send the clicked word or its position. Counts and durations are numeric. Loading another page of results does not start a search.

| Event | Trigger | Fields beyond platform |
| --- | --- | --- |
| `page_viewed` | Page loads | None |
| `search_mode_changed` | User switches tabs manually | `search_mode` |
| `example_used` | Example fills the form | None |
| `search_submitted` | Explicit search starts | Search fields |
| `search_results_viewed` | First page of an explicit search appears, including zero results | Search fields, `result_count`, `response_time_ms` |
| `more_results_viewed` | More words appear | Search fields, `result_count`, `response_time_ms`, `page_number` |
| `search_failed` | User sees an error | Search fields, `error_type` (timeout or request_failed), `page_number`, `response_time_ms` |
| `new_word_started` | User selects Nytt ord | None |
| `share_clicked` | User activates Dela, including attempts later cancelled | `search_mode` |
| `share_link_copied` | Clipboard write succeeds | `search_mode` |
| `search_link_opened` | A valid new search link starts a lookup | Search fields |

Use `shared_link` for the Dela marker and `deeplink` for untagged search URLs. Neither proves delivery or identifies a sender. Exclude both from `search_submitted` and `search_results_viewed`. Restoring a known history entry, including reload, emits no new search or link event. Continue measuring subsequent searches normally. Never send the fragment, URL or referrer to Mixpanel.

### Changes and verification

1. Use fixed snake_case names and descriptive past-tense verbs for completed actions. Prefix booleans with `is_`.
2. Track the relevant state transition. For example, call `track('new_word_started')` after clearing the form. Never track each keystroke, individual results or stale responses.
3. Update the allowlist in `web/public/metrics.js`, tests and table together. Exclude letters, patterns, answers, free text, full URLs, raw errors and personal data from custom properties.
4. Run `node --test`. Intercept test traffic to verify the EU endpoint, a new ID after reload and working search when Mixpanel is blocked. Check event names and data types in Mixpanel Live View when available.
