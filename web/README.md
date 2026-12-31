# Web development rules

[Agent instructions](AGENTS.md) · [Test cases](../handbook/testing.md) · [Deployment](../handbook/deployment.md)

Run `npm start` from the repository root or use the [local quick start](../README.md#quick-start) to bind only to localhost. Run `npm test` for the unit suite, `npm run test:browser` for browser checks and `node web/standalone.mjs` to build the offline file. See [CI setup](../handbook/ci.md) for browser dependencies.

## Where to start

| Task | Files |
| --- | --- |
| Structure, typography, motion and narrow screens | [index.html](public/index.html) and [style.css](public/style.css) |
| Focus, paste, reset and loading states | [app.js](public/app.js) and [cells.js](public/cells.js) |
| Matching and length suggestions | [match.js](public/match.js) and [clues.js](../database/clues.js) |
| Pagination and database responses | [search.js](public/search.js) |
| Analytics and privacy | [metrics.js](public/metrics.js) and the [measurement plan](../AGENTS.md#measurement-plan) |
| Standalone HTML | [standalone.mjs](standalone.mjs) |

## Preserve the search experience

- Start on **Ledtråd** with no length constraint. Keep clue text uppercase and center the letter cells and answer groups. Users must be able to search by letters alone. Avoid additional required steps.
- Preserve Swedish characters, keyboard navigation and visible focus. Test ten cells on a narrow screen and check reduced motion.
- Prefer the latest search over stale responses. Distinguish empty results from network errors.
- Edit the dictionary sources and rebuild according to the [source register](../handbook/data-sources.md). Never hand-edit generated tables or the SDK bundle.
- Use relative paths for app assets. Test the legacy `/Kryssklart/` path, an unlisted subdirectory and the public root. The offline build assembles files explicitly, so test new modules in that build too.

Keep contributor instructions here, outside `web/public/`. The root `AGENTS.md` directs web contributors to this guide.

## Reviewed puzzle answers

On a settled preview or explicit submission the web app queries [Supabase](../database/search/api.sql) for a page of answers. The server ranks by length, distinct puzzle count, inference and spelling. The browser groups by length. The frequency is never displayed. Show the grouped words directly below the panel at every width. Center each length label just above its answers without divider lines. Keep the labels lighter than the words with at least 4.5:1 contrast against the page. Announce the clue result count to screen readers and focus the first answer or empty state. Keep the visible word count and length controls in **Bokstäver**. On a service failure the app asks the user to retry. No reviewed dataset is bundled in either build.

## Long words and personal files

**10+** expands choices 10–21. A pattern with at least one known letter can trigger a preview after at least 450 ms. Submit an empty pattern explicitly. Automatic previews skip Mixpanel. A settled preview can still count in [private search statistics](../database/analytics/README.md). Cancel pending work on edits, reset and tab changes. All lengths use the same paginated API.

Standalone search requires internet access. Neither build contains dictionary data. Keep personal files outside Git.

## Footer

Keep the footer in normal flow after at least one full viewport of search content.
Keep service terms separate from source licenses. Preserve the per-result Wiktionary
links in the credits.

## Solglimt

Keep the sky blue in both search modes and match the browser theme color to the panel. Use a warm off-white page and preserve contrast for white button labels.

Three decorative clouds drift behind the sun at different heights and speeds.
Each starts and ends outside the panel so the loop stays invisible. Keep the
clouds still with reduced motion and leave pointer input to the sun and controls.

Every 30 seconds the visible sun randomly blinks, stretches its rays, tilts or smiles.
Exclude the previous gesture. Typing, searching, resetting and shuffling do not trigger
gestures or restart the interval. Keep the short peek on manual tab changes and skip
overlapping movements. A background tab or reduced motion stops the timer and clears
the current animation. Start a fresh interval on return.

Shuffling draws three new examples from a local pool without submitting a query.
Selecting one uses the existing example search path. Keep the first three examples
stable for each tab and verify that new suggestions work with the Supabase search.
Show one single word and two phrases in clue mode. Choose clues with at least
three answers and check that each answer leads to further results.
Respect reduced motion and keep automatic previews still.

### Sun Easter egg

Click, tap or activate the sun with Enter or Space to draw one of six silent
reactions without replacement. Five activations within 1.5 seconds interrupt
the current trick and make the sun sulk. Other taps during a trick count
towards the shortcut without queuing effects. Reduced motion disables tricks.
Keep the native touch highlight transparent on the sun and preserve visible keyboard focus.

### Answer boundaries

Accept a complete single word of 1–21 Swedish letters per answer. Reject invalid personal and remote rows before packing answers into space-delimited indexes. Spaces in those indexes separate distinct answers. Keep multiword clues intact, omit the clue itself from its results and deduplicate answers across sources. Only [reviewed synonym pairs](../ingestion/words/README.md#reviewed-reverse-synonyms) generate extra reverse links.

## Search introduction

After a crossword or Synlex import, follow the [counting guide](../database/README.md#refresh-the-homepage-counts). The static tagline in [index.html](public/index.html) shows reviewed crossword clues and synonyms separately. Keep the digits together with `&nbsp;` and check wrapping on mobile.

## Search and link previews

Keep the Swedish title, meta description and explanations of both tabs in [the initial HTML](public/index.html). The logo is the main heading. Keep the compact count line above the search and the two short guides below the results, before the footer. The guides are readable without JavaScript. Enable their example buttons only when the search handlers are ready. Each button switches to the matching tab and runs an example using the same measurement rules as the other examples. The [Pages build](pages.mjs) adds the canonical link, Open Graph tags, large card and single-page sitemap only in public mode. Keep `publicBase` an HTTPS root URL. If the domain changes, also review analytics restrictions and monitoring separately.

To refresh the sharing image after a branding change, run `node web/sharing-card.mjs` after installing the [browser dependencies](../handbook/ci.md). Review and commit the 1200 × 630 PNG. The generator uses the existing logo, sun, clouds and DM Sans locally. The normal build needs no browser. Run `npm test` and `npm run test:browser` to verify both build modes and [read the page without JavaScript](checks/discovery.mjs). See the [launch checklist](../handbook/deployment.md#search-visibility-at-launch).

## Reporting a result

[report.js](public/report.js) opens a native dialog below nonempty results. Confirming sends the selected result and the visible search text using the [report contract](../contracts/README.md). Never track the dialog or its contents. Before releasing this UI, complete the [database and owner job setup](../database/reports/README.md).
