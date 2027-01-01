# A first tour of Supabase

For proposed runtime ownership and the grants needed at each boundary, see the [access guide](../database/access/README.md). Check deployed state separately.

[Start here](first-change.md) · [Swedish offline guide](sa-fungerar-kryssklart.html) · [Import instructions](../database/README.md)

Kryssklart runs a static website. Supabase runs PostgreSQL, the database that actually finds words. A clue asks **what this phrase can mean**. A pattern asks **which words fit the squares**. They use different indexes. The first example below does not require the solver to know a length.

## Find the data without changing permissions

Open the **Kryssklart** project in Supabase. In **Table Editor** use the schema selector above the table list. Choose **kryssklart** and locate **ord**, **long_word** and **dictionary**. Use **Database → Schema Visualizer** to inspect relationships without opening private rows. Select **puzzle_import** for editorial evidence and **search_stats** for private statistics. In **Database → Functions** select **public** to find the browser entry points. Dashboard labels can change.

A schema is a named group of objects. A table stores rows. A view is a saved query. An RPC is a function the browser can call over HTTP. A primary key (PK) identifies one row, sometimes using several columns together. A foreign key (FK) requires a matching parent. An index speeds up a lookup. RLS stands for row-level security. Grants, RLS and the set of schemas exposed through the Data API are separate controls. An empty public table list is expected here. If you lack access, check project and role with the owner. Never expose a private schema to make it appear.

## Follow two searches

```mermaid
flowchart TD
  UI["Browser · app.js"] -->|clue key| A["public.kryssklart_answers"]
  UI -->|pattern| S["public.kryssklart_sok"]
  A --> AP["kryssklart.answer_page"]
  S --> WP["kryssklart.word_page"]
  AP --> C["charge · shared request budget"]
  WP --> C
  AP --> D[(dictionary)]
  AP --> R["clue_answers · permitted observations"]
  WP -->|1 to 10| W["sok → ord"]
  WP -->|11 to 21| L[(long_word)]
  AP --> P["One ranked page + total"]
  WP --> P
  P --> U["Browser displays results"]
  U -.-> O["Separate optional delivery · observe_search"]
  U -.-> F["Explicit user report · kryssklart_report"]
```

Arrows here describe calls and data flow. Only the ER diagram below draws database constraints.

### Gås runt i Mekka → KABA

1. [normalizeClue](../web/public/match.js) normalizes Unicode to NFC, lowercases, strips selected edge punctuation and compresses whitespace. The result is `gås runt i mekka`. Preserve Swedish letters. [searchClue](../web/public/search.js) turns the UTF-8 bytes into a SHA-256 digest expressed as 64 lowercase hex characters. Identical inputs give identical keys. This permits exact lookup and offers no confidentiality guarantee.
2. The browser POSTs `nyckel` and `start_rad=0` to `/rest/v1/rpc/kryssklart_answers`. [answer_page](../database/search/api.sql) combines two candidate sets. One matches dictionary.digest. The other compares the key with puzzle_import.clue_key(normalized_clue) using the [reviewed lookup](../database/observations/002_clue_lookup.sql). The shared digest is a logical match, with no FK. The example illustrates a possible result without claiming which source supplied it.
3. For a puzzle answer, the latest review must be verified, evidence must come from an active batch and the latest document rights must allow public_lookup or public_index. A competing active reading of the same puzzle, row, column and direction blocks publication unless rejected. Count distinct puzzles so scanned copies cannot inflate popularity. The reviewed branch contributes at most 100 answers. Permission for lookup alone does not permit a downloadable index.
4. Merge identical answers. Shorter answers come first, then higher distinct puzzle counts, then answers supported by more than inferred inflections alone, then alphabetical order with Å, Ä, Ö last. A four-letter match such as **KABA** appears under its length. The extra wiki list supports attribution. The page omits individual evidence, counts per answer and source documents. Selecting an answer starts a new clue lookup.

### B?K → BOK

1. Set length three. B and K fix the edge cells. Each question mark stands for exactly one letter. The POST to `kryssklart_sok` carries `{"monster":"B?K","start_rad":0}`. No clue key participates.
2. [word_page](../database/search/api.sql) validates the request. At 1–10 cells [sok](../database/03-sok.sql) matches **ord** by length and pattern. **BOK** fits. Base forms precede inflections, then frequency descends and spelling breaks ties.
3. At 11–21 cells the same browser request uses **long_word**, matching the stored length and replacing each ? with SQL's one-character wildcard. The saved position within that length determines order. A long word can fit without ever having appeared in a reviewed puzzle.
4. Both modes return up to 12 words per page and a total before pagination. Offsets are 0, 12, …, 108. A completely unknown pattern allows only 0 and 12. A high total does not imply all rows can be downloaded. Letter mode shows a count, clue mode groups answers. A valid zero, a network failure and a quota pause need different messages.

## Stored data by schema

### puzzle_import · editorial provenance

Each line connects one parent to zero or many children. For example, one document may have multiple rights decisions. Evidence links many grids to many observations through two FKs. The diagram selects identifying and explanatory columns.

```mermaid
erDiagram
  batches ||--o{ documents : contains
  documents ||--o{ permissions : receives
  documents ||--o{ grids : contains
  puzzles ||--o{ grids : identifies
  puzzles ||--o{ observations : locates
  grids ||--o{ evidence : supplies
  observations ||--o{ evidence : supported_by
  observations ||--o{ reviews : receives
  batches {
    text batch_id PK
    timestamptz withdrawn_at
  }
  documents {
    bigint id PK
    text batch_id FK
    text source_id
  }
  permissions {
    bigint id PK
    bigint document_id FK
    text rights
  }
  puzzles {
    bigint id PK
  }
  grids {
    bigint id PK
    bigint document_id FK
    bigint puzzle_id FK
  }
  observations {
    bigint id PK
    bigint puzzle_id FK
    integer row_no
    integer col_no
    text direction
    text normalized_clue
    text answer
  }
  evidence {
    bigint grid_id PK, FK
    bigint observation_id PK, FK
  }
  reviews {
    bigint id PK
    bigint observation_id FK
    text decision
  }
```

A batch is one import that can be withdrawn. A document records a source edition and parser. A grid is one appearance of a puzzle. A puzzle represents the underlying crossword. An observation proposes an answer at a slot. Evidence records the original clue and trace. Permissions record publication rights and reviews record editorial decisions. A verified reading can still lack permission.

### kryssklart · search and feedback

These tables have no declared FKs. The columns in the middle form the PK unless specified.

| Table | Key | Purpose |
| --- | --- | --- |
| ord | ord | Short spelling, langd, grundform and frekvens |
| long_word | word | Longer spellings, unique length and position pair |
| dictionary | digest, answer, source | Many answers per clue key. Synlex, phrases, facts, definitions, Wiktionary and inflection evidence share the table. Source distinguishes independent entries. |
| quota_day | day_id | Daily salt for short-lived network tokens |
| search_usage | day_id, peer_id | Shared counters across search modes |
| report_usage | day_id, peer_id | Separate report budget |
| reports | id | Private term, choice, note, status and creation time. No automatic dictionary edits. |
| quota | slot | Earlier minute counter. Current charge uses search_usage. |
| release56_backup | No PK | Deployment-specific function definitions and grants. Keep private. |

### search_stats · separate from the word list

| Table | Key | Purpose |
| --- | --- | --- |
| search_events | event_id | One delivery, including outcome and timing. A failed request has no term or match count. |
| search_daily | Unique group, no PK | day, kind, method, outcome, matches, engine and dictionary group counts and elapsed totals without text |
| search_terms_daily | day, kind, term, method, matches, engine, dictionary | Successful searches including zero hits. Keep the exact match distribution. |
| budget | singleton | Independent minute and daily write caps |

An event and its daily counters are written in one transaction. Repeating an event ID while it is retained skips both increments. There is no FK back to expiring events. The dictionary column here is a version label. See [retention, erasure and weighted averages](../database/analytics/README.md).

### Views and functions

- **public** has five project RPCs and no project tables in the snapshot. The two current searches above share [charge](../database/search/api.sql). The legacy kryssklart_ledtrad calls legacy_answers for older clients. kryssklart_report calls submit_report. observe_search calls search_stats.record_event.
- **puzzle_import** contains the views current_readings and eligible_pairs. Inspect them for editorial review. The live indexed lookup checks matching slots directly. ingest handles import and clue_key derives a lookup key.
- **kryssklart.report_digest** handles report cleanup and counting. **search_stats.purge** expires raw events. Neither is a public reading interface.

## Verification and maintenance

Compared production catalog metadata with main at `0108573` on 2026-12-30. Checked four schemas, 21 tables, two views, PKs and eight FKs. The bodies of 16 functions matched repository SQL ignoring whitespace and line comments. This does not certify ACLs, data content or full migration parity. The production puzzle_import base objects and ingest exist without a complete bootstrap on main. See [PR 19](https://github.com/Tursut/Kryssklart/pull/19). release56_backup is also absent from the normal install scripts. The [fixture](../database/search/fixture.sql) only simulates prerequisites in disposable CI.

After a migration compare information_schema.tables and columns, pg_constraint, pg_views and pg_proc with the ordered SQL files. Check PK order, nullable FKs, security modes, grants and actual RPC callers. Update both diagrams, the [Swedish tour](sa-fungerar-kryssklart.html), contracts and synthetic tests in the same PR. Preview Mermaid in GitHub, verify both examples without private records and record the checked revision. Never paste private definitions or production rows into an issue.
