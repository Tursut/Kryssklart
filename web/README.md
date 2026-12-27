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

The local clue lookup combines the optional [reviewed snapshot](public/reviewed.js) with dictionary results. Observed answers come first in descending order of distinct puzzles. Matching still checks word length and every known letter. Clue text never leaves the browser. The empty snapshot is valid while no entries qualify.

The [export tool](../ingestion/export_reviewed.py) requires the private view from [the import change](https://github.com/Tursut/Kryssklart/pull/19). Use a trusted environment with Python 3.11+, psycopg 3 and an owner-approved libpq connection. The exporter only reads normalized clues and answers from the eligible view. It writes a new candidate module outside the repository. It does not publish or include document IDs, frequencies, source files, notes or evidence.

```sh
python3 ingestion/export_reviewed.py ../private/reviewed-candidate.js
```

Review all changes to public content and required attribution before copying a candidate to web/public/reviewed.js. Check that the view still reflects the latest decisions. Keep originals and private data outside Git. Run unit, index and browser checks, including a known approved clue from the candidate. Verify both the website and offline file. Merge through a reviewed release PR and follow the [deployment guide](../handbook/deployment.md). Regenerate and release again after withdrawals or rights changes. Existing downloaded copies cannot be recalled.

## Long words and personal files

**11+** selects 11–21 cells. The browser only requests the long-word module for longer dictionary searches. It never submits these patterns to the 1–10 cell API. The offline build embeds that module.

**Egna ledtrådar** reads a local UTF-8 JSON Lines file of up to 8 MB. Each line contains a clue, uppercase answer of 1–21 letters and a positive puzzle count, for example `["provord","MUSIK",2]`. The largest count wins for duplicates. The file stays in page memory. Closing the file or reloading removes the collection. Search events are suppressed while a collection is active. The usual Supabase pattern search still applies to short words on dictionary fallback. Never add personal files to the repository.
