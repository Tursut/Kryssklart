# Architecture and ownership

[Home](../README.md) · [Workflow](../CONTRIBUTING.md) · [Decisions](decisions/README.md)

Kryssklart accepts a Swedish clue, a letter pattern or both. All suggestions must match the length and known letters. Search must remain usable when analytics is blocked.

## Search flow

```mermaid
flowchart TD
  A[Letters and optional clue] --> B{Known local or reviewed clue?}
  B -->|Yes| C[Filter suggestions by the grid]
  C --> D[Show answers or suggest another length]
  B -->|No or empty| E[Search by letter pattern]
  D -->|User selects dictionary only| E
  E --> F[Web app uses Supabase]
  E --> G[Offline build uses a small test dictionary]
```

[app.js](../web/public/app.js) coordinates input and results. [match.js](../web/public/match.js) normalizes patterns and clues. [clues.js](../web/public/clues.js) loads static tables on demand. If a table fails to load, the app explains the fallback and searches by letters. A known clue with a mismatched length has a separate result state.

## Responsibilities

| Area | Owns | Interface |
| --- | --- | --- |
| [Web](../web/README.md) | UI, search logic, analytics and offline build | Reads static tables and calls the search function |
| [Database](../database/README.md) | SQL, table access and Postgres imports | Returns pattern matches and reviewed clue answers |
| [Ingestion](../ingestion/README.md) | Source selection, licenses, processing and quality | Supplies word data or reviewed tables for the web app |

The [shared contracts](../contracts/README.md) cover the word file, search response and puzzle observations. Coordinate changes to multiple areas in one issue, for example when a new table needs both a browser reader and offline support.

## Current interfaces

- **Letters.** [search.js](../web/public/search.js) sends a POST request to `/rest/v1/rpc/kryssklart_sok` with a body such as `{"monster":"B?K","start_rad":0}`. Each page contains `total` and `words`. The next page starts at offset 12. The [SQL function](../database/03-sok.sql) validates input and returns at most twelve matches.
- **Clues.** The browser checks local dictionaries and submits an exact digest to the [clue lookup](../contracts/README.md#reviewed-clue-lookup). Several answers can share a clue. Table URLs are fixed. See the [source register](data-sources.md) for build instructions.
- **Analytics.** The [measurement plan](../AGENTS.md#measurement-plan) defines the events. Mixpanel must never receive clue text, answers or patterns. Displaying a result does not establish that it was correct.

## Planned work

[Proposal #8](https://github.com/Tursut/Kryssklart/issues/8) covers shared data formats and image parsing. The `ingestion/` directory builds the existing dictionaries and documents the handoff for new sources. A common image parser, automatic review queue and database for submitted puzzles are still proposals. Document changes to public data flows in a separate decision with test cases.
