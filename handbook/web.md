# Web development rules

[Agent instructions](../AGENTS.md) · [Test cases](testing.md) · [Deployment](deployment.md)

## Where to start

| Task | Files |
| --- | --- |
| Structure, typography, motion and narrow screens | [index.html](../docs/index.html) and [style.css](../docs/style.css) |
| Focus, paste, reset and loading states | [app.js](../docs/app.js) |
| Matching and length suggestions | [match.js](../docs/match.js) and [clues.js](../docs/clues.js) |
| Pagination and database responses | [search.js](../docs/search.js) |
| Analytics and privacy | [metrics.js](../docs/metrics.js) and the [measurement plan](../AGENTS.md#measurement-plan) |
| Standalone HTML | [standalone.mjs](../standalone.mjs) |

## Preserve the search experience

- Put the cells first. Keep the optional clue centered and uppercase. Users must be able to search by letters alone. Avoid additional required steps.
- Preserve Swedish characters, keyboard navigation and visible focus. Test ten cells on a narrow screen and check reduced motion.
- Prefer the latest search over stale responses. Distinguish no results, mismatched lengths and network errors.
- Edit the dictionary sources and rebuild according to the [source register](data-sources.md). Never hand-edit generated tables or the SDK bundle.
- Use relative paths. Pages serves the site under `/Kryssklart/`. The offline build assembles files explicitly, so test new modules in that build too.

Keep contributor instructions here, outside `docs/`. The root `AGENTS.md` directs web contributors to this guide.
