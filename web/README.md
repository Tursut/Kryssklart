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

### Starting another word

The **Kryssklart** logo returns to the start screen in **Ledtråd** and clears both inputs. The link stays on the current deployment path. Back restores the previous search.

**Nytt ord** keeps the selected tab, clears both inputs, restores five empty cells and shows the examples. A mouse click or keyboard activation puts focus in the clue field or the first cell. A tap keeps focus on the button so the solver can choose an example without opening the keyboard or jumping to the top of the page. Back restores the last confirmed search.

## Reviewed puzzle answers

On a settled preview or explicit submission the web app queries [Supabase](../database/search/api.sql) for a page of answers. The server ranks by length, distinct puzzle count, inference and spelling. The browser groups by length. The frequency is never displayed. Show the grouped words directly below the panel at every width. Center each length label just above its answers without divider lines. Keep the labels lighter than the words with at least 4.5:1 contrast against the page. Announce the clue result count to screen readers and focus the first answer or empty state. Keep the visible word count and length controls in **Bokstäver**. On a service failure the app asks the user to retry. No reviewed dataset is bundled in either build.

In both modes, show “Tryck på ett ord för att söka vidare.” once below the answers whenever there are selectable words. Selecting a word starts a new clue search. Back restores the previous search.

### When a search returns no matches

For an empty clue result, keep the full clue in the field and show **Ingen träff på ledtråden.** Offer a direct switch to **Bokstäver**. Never suggest isolated fragments or remove words.

[Spelling help](public/spelling.js) looks for one unambiguous typo in one word. It uses a small set of common Swedish spellings and handles triple keystrokes more broadly. It intentionally misses some typos. It contains no answer data.

After an exact miss, check at most one corrected full clue with the existing lookup. This counts against the network quota but emits no search event. Skip checks under load. Ignore failed or stale replies. Only show a suggestion if the checked first page contains answers. Uppercase just the corrected clue, as in “Menade du **SNABB**?”. Selecting the button uses that page as a regular form search. Back restores the original spelling.

For an empty letter result, keep the pattern and suggest checking the length or a known letter. Request failures keep the existing retry message.

## Long words and personal files

**10+** expands choices 10–21. A pattern with at least one known letter can trigger a preview after at least 450 ms. Submit an empty pattern explicitly. Automatic previews skip Mixpanel. A settled preview can still count in [private search statistics](../database/analytics/README.md). Cancel pending work on edits, reset and tab changes. All lengths use the same paginated API.

Standalone search requires internet access. Neither build contains dictionary data. Keep personal files outside Git.

## Footer

Keep the footer in normal flow after at least one full viewport of search content.
The terms lead directly into the source and license credits, followed by the
return link. Preserve the per-result Wiktionary links in the credits.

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

On each page load, draw a placeholder, one single-word button and two phrase
buttons from separate local pools. Keep the draw across tab changes and resets.
**Nya exempel** replaces all four clues without repeating the current choices.
The letters tab still starts with three fixed patterns and shuffles independently.
Only selecting a button starts an example search. Verify new examples with the
Supabase search. Choose buttons with at least three answers and check that each
answer leads to further results.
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

After a crossword or Synlex import, follow the [counting guide](../database/README.md#refresh-the-homepage-counts). The static tagline in [index.html](public/index.html) uses “Korsordshjälp med tiotusentals ledtrådar och synonymer”. Keep the counts in the guide and check wrapping on mobile when changing the copy.

## Search and link previews

Keep the Swedish title, meta description and explanations of both tabs in [the initial HTML](public/index.html). The logo is the main heading. Keep the tagline above the search and the two short guides below the results, before the footer. The guides are readable without JavaScript. Enable their example buttons only when the search handlers are ready. Each button switches to the matching tab and runs an example using the same measurement rules as the other examples. The [Pages build](pages.mjs) adds the canonical link, Open Graph tags, large card and single-page sitemap only in public mode. Keep `publicBase` an HTTPS root URL. If the domain changes, also review analytics restrictions and monitoring separately.

The public build also adds the Bing Webmaster Tools verification tag (`msvalidate.01`) to the homepage head. Keep the tag in place after verification so Bing can recheck ownership.

To refresh the sharing image after a branding change, run `node web/sharing-card.mjs` after installing the [browser dependencies](../handbook/ci.md). Review and commit the 1200 × 630 PNG. The generator uses the existing logo, sun, clouds and DM Sans locally. The normal build needs no browser. Run `npm test` and `npm run test:browser` to verify both build modes and [read the page without JavaScript](checks/discovery.mjs). See the [launch checklist](../handbook/deployment.md#search-visibility-at-launch).

## Reporting a result

[report.js](public/report.js) opens a native dialog below nonempty results. Confirming sends the selected result and the visible search text using the [report contract](../contracts/README.md). Never track the dialog or its contents. Before releasing this UI, complete the [database and owner job setup](../database/reports/README.md).

## Search links

[links.js](public/links.js) stores the active search in the URL fragment. For example, `#q=ljus+tid` opens **Ledtråd** and `#b=b_k` opens **Bokstäver** with the middle cell blank. An all-unknown pattern preserves the requested length. Opening a link fetches current results from the first page. The fragment stays out of the initial HTTP request but remains visible to recipients and can persist in browser history. The search and optional statistics requests still follow their existing privacy rules.

Use **Dela** below any completed result, including zero matches. The share action uses the current host and path, removes unrelated query parameters and adds `&via=share` to the outgoing link. Treat links from unlisted builds as private. Native sharing falls back to copying and finally to a selectable URL. Cancelling native sharing leaves the clipboard unchanged. Standalone files do not share local paths.

Typing updates one draft history entry. Enter, selecting an answer, pagination or a two-second pause confirms a preview. Back and Forward restore earlier searches. Link openings use [separate statistics](../database/analytics/README.md#search-link-upgrade-112). A new manual search resumes normal attribution.

## Krysskluringen

Use `/kluring/?id=krona` for the first challenge. Each tuple in
`public/kluring/puzzles.js` contains a permanent ID, clue, target, zero-based
reveal order and accepted answers with explanations. Preserve IDs when adding
new rounds. Answers are public, and guesses stay in memory. Hints lock letters
of the target, so alternative answers work while they fit the revealed cells.
The share button includes a clean URL only on the live origin. Unlisted
previews share just the prompt. The offline search file does not include this
separate page. Run both test suites when adding puzzles.

## Homepage social links (#143, #144)

The invitation follows the results and precedes the search tips. Confirm the
public Instagram profile in `public/index.html` and set `page` in
`public/social.js` to the verified public Facebook Page URL. Leave it empty
until verified. A Page alone enables the follow invitation.

After publishing a puzzle, open the post while signed out. Copy its public
permalink into `post` and set `date` to the Swedish publication date
(`YYYY-MM-DD`) in the same change. Use a canonical /posts/ link when possible.
Release the website as usual. No Facebook API is called. The editor must
verify availability and clear the post and date if the post is removed.
Old links expire at midnight in Europe/Stockholm. No daily site update is
needed if only the follow invitation is wanted.

Run `npm run test:browser` for the date rollover and layout checks. Verify
the live destinations while signed out before release.
