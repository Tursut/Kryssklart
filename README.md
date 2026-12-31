# Kryssklart

**New to the project?** [Download the Swedish illustrated guide](https://github.com/Tursut/Kryssklart/raw/refs/heads/main/handbook/sa-fungerar-kryssklart.html) and open it locally without a server. [HTML source](handbook/sa-fungerar-kryssklart.html) · [Database and search diagrams](handbook/database-map.md) · [First change and decision history](handbook/first-change.md)

Kryssklart helps people solve Swedish crosswords. Search **Ledtråd** for answers of any length or **Bokstäver** for words matching a pattern.

[Open Kryssklart](https://kryssklart.se/) · [Run Kryssklart locally](#quick-start) · [Choose an issue](https://github.com/Tursut/Kryssklart/issues) · [Contribute](CONTRIBUTING.md) · [Agent instructions](AGENTS.md)

## Quick start

Use Git, Node.js 20 or later with npm, and Python 3. The web app and unit tests need no package installation.

```sh
git clone https://github.com/Tursut/Kryssklart.git
cd Kryssklart
npm test
python3 -m http.server 3000 --bind 127.0.0.1 --directory web/public
```

Open [localhost](http://127.0.0.1:3000/), type **Gås runt i Mekka** in the **Ledtråd** field. Click **Sök** and look for KABA. Stop the server with Ctrl+C. If port 3000 is busy, change it in both the command and URL. The alternative `npm start` listens on all network interfaces.

All searches require Supabase. The standalone HTML contains the UI only. See the [database upgrade](database/search/README.md) before deploying. Run `npm test` for public tests. Dataset regression tests require private inputs.

## Project guide

The [web app](web/README.md), [database](database/README.md) and [ingestion tools](ingestion/README.md) each have a README and agent instructions. Run npm commands from the repository root. Consult the [shared contracts](contracts/README.md) before changing an interface.

| Task | Start here |
| --- | --- |
| Understand the search flow and responsibilities | [Architecture](handbook/architecture.md) |
| Change the interface | [Web guide](web/README.md) |
| Work on SQL or Supabase | [Database guide](database/README.md) |
| Evaluate a source or input format | [Ingestion guide](ingestion/README.md) and [source register](handbook/data-sources.md) |
| Take over a task or submit a change | [Contribution workflow](CONTRIBUTING.md) |
| Verify a change | [Testing](handbook/testing.md) and [GitHub Actions](handbook/ci.md) |
| Release or roll back the website | [Deployment](handbook/deployment.md) |

**Connect Cloudflare Pages to protected main with `npm run build` and output `dist`.** See [deployment settings](handbook/deployment.md) for unlisted testing, explicit launch and the separate manual fallback. Keep project documentation in `handbook/`. The repository is public. Keep private crossword images, answer keys and secrets outside it.

## Using the letter grid

- The grid starts with five cells. Shortening a word clears positions beyond the new length.
- Type in any cell. Use a space or question mark to skip an unknown letter. Use arrow keys to move. Backspace in an empty cell moves to the previous one.
- Paste a pattern such as `A?G??` in the first cell to set the length automatically. A period, underscore or hyphen also represents an unknown letter.
- After a pause of at least 450 ms the app previews matches for a nonempty pattern. Press Enter or **Sök ord** to search immediately. With no letters filled in, the app shows a sample of words of that length. Letter results appear in pages of twelve. Select a result to look it up as a clue.
- **Nytt ord** (New word) clears the clue and restores five empty cells.

## Clue search

Enter a word or phrase. From two normalized characters the app can preview after a pause of at least 450 ms. Press **Sök** to submit immediately. Results are grouped by length. Within each group, answers found in more distinct puzzles appear first. The words appear directly below the search panel. Screen readers announce the result count. Use **Bokstäver** for a separate search by length and known letters.

On submission it sends a page offset and a SHA-256 digest of the normalized clue to Supabase. Anyone with the same clue can reproduce the key. If the service fails, a notice asks you to retry. Use **Bokstäver** to look for other words. Switching tabs preserves each search. Selecting an answer opens **Ledtråd** and starts a new search for that word.

The current index contains 113,375 searchable formulations and 43,368 distinct answers. Of those formulations, 99,271 contain multiple words and 59,045 come from templates. Several formulations can describe one fact. Measure real-world accuracy separately. Generated suggestions may contain errors. Search uses no AI service.

See the [phrase sources](ingestion/fraser/README.md) and [facts and Wiktionary guide](ingestion/fakta/README.md). Run `node ingestion/fakta/kontroll.mjs` to validate and count normalized formulations.

## Word search and data credits

The web app searches 313,912 word forms of 1–10 letters via Supabase and 520,194 word forms of 11–21 letters via Supabase. Select **10+** for lengths 10–21. We normalize and deduplicate entries, exclude multiword expressions and certain tagged proper names, and average frequencies across fiction, newspapers and web forums. Base forms come first, followed by inflections. Higher frequency ranks first within each group.

Språkbanken provides both sources under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

- Språkbanken (2017). [SALDOs morfologi](https://doi.org/10.23695/agcm-ny22).
- Zechner, Niklas (2025). [Frekvenslexikonet Flex](https://doi.org/10.23695/7kq9-6n10).

The [database guide](database/README.md) covers import and verification. The web app uses a Supabase publishable key. The server validates the pattern and returns up to twelve words per request. A network error displays a separate message.

## Search analytics

[Private Supabase statistics](database/analytics/README.md) include settled previews. This separate request can send normalized text or letter patterns. Daily term groups persist after individual events expire. [Explicit reports](database/reports/README.md) are a third, independent path.

The published site uses [Mixpanel EU](https://docs.mixpanel.com/docs/privacy/eu-residency). The [measurement plan](AGENTS.md#measurement-plan) defines eleven events. The search funnel counts explicit searches, including answer clicks. Automatic previews and [search link openings](web/README.md#search-links) stay outside the funnel. Mixpanel receives no words, patterns or answers. Each page load gets a fresh ID. The site honors Do Not Track and Global Privacy Control and currently displays no consent dialog.

To estimate the percentage of non-example searches that show at least one result in Mixpanel Insights, use **total events** over the same period and filter both series by `is_example = false`.

- A counts `search_results_viewed` events with `result_count > 0`.
- B counts `search_submitted` events.
- Report `100 * A / B`. If B is zero, the metric is undefined.

This measures whether suggestions appeared. It cannot tell whether a suggestion solved the puzzle. The denominator includes canceled and failed searches. Unique IDs do not measure unique people.

The SDK is bundled. When upgrading it, update the lockfile, run `npm ci` and `npm run bundle-mixpanel`, then include the generated bundle and its license in the release.
