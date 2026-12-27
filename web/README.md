# Web development rules

[Agent instructions](AGENTS.md) · [Test cases](../handbook/testing.md) · [Deployment](../handbook/deployment.md)

Run `npm start` from the repository root or use the [local quick start](../README.md#quick-start) to bind only to localhost. Run `npm test` for the unit suite, `npm run test:browser` for browser checks and `node web/standalone.mjs` to build the offline file. See [CI setup](../handbook/ci.md) for browser dependencies.

## Where to start

| Task | Files |
| --- | --- |
| Structure, typography, motion and narrow screens | [index.html](public/index.html) and [style.css](public/style.css) |
| Focus, paste, reset and loading states | [app.js](public/app.js) |
| Matching and length suggestions | [match.js](public/match.js) and [clues.js](public/clues.js) |
| Pagination and database responses | [search.js](public/search.js) |
| Analytics and privacy | [metrics.js](public/metrics.js) and the [measurement plan](../AGENTS.md#measurement-plan) |
| Standalone HTML | [standalone.mjs](standalone.mjs) |

## Preserve the search experience

- Put the cells first. Keep the optional clue centered and uppercase. Users must be able to search by letters alone. Avoid additional required steps.
- Preserve Swedish characters, keyboard navigation and visible focus. Test ten cells on a narrow screen and check reduced motion.
- Prefer the latest search over stale responses. Distinguish no results, mismatched lengths and network errors.
- Edit the dictionary sources and rebuild according to the [source register](../handbook/data-sources.md). Never hand-edit generated tables or the SDK bundle.
- Use relative paths. Pages serves the site under `/Kryssklart/`. The offline build assembles files explicitly, so test new modules in that build too.

Keep contributor instructions here, outside `web/public/`. The root `AGENTS.md` directs web contributors to this guide.

## Reviewed puzzle answers

On explicit submission the web app queries [the Supabase function](../database/observations/002_clue_lookup.sql) alongside its static dictionaries. It shows matching answers in descending order of distinct puzzle count. Changing individual letters filters the last result locally. On a service failure the app reports reduced coverage and continues with the local dictionaries. No reviewed dataset is bundled in either build.

## Long words and personal files

**11+** selects 11–21 cells. The browser only requests the long-word module for longer dictionary searches. It never submits these patterns to the 1–10 cell API. The offline build embeds that module.

The standalone build retains **Egna ledtrådar** for local testing. Files stay in memory and disappear when closed or on reload. The web app requires no file. Keep personal files outside Git.
