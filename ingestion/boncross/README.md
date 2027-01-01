# Extract solved BonCross puzzles from a local PDF

This offline reader accepts a native PDF with embedded BonCross text and vector grids. It produces **candidates for private review**. A separate process obtains files and records permission to use them. The reader never downloads puzzles, contacts a database or builds public indexes.

## Run one job per edition

Use Python 3.11+ and a private directory outside the checkout. Run these commands from the repository root. Replace the sample path and IDs with the values supplied by the collector. The pinned PyMuPDF dependency is available under the [AGPL or a commercial license](https://pymupdf.readthedocs.io/en/latest/about.html#license). Review its terms before distributing or hosting a tool.

```sh
python3 -m venv ../boncross-env
../boncross-env/bin/python -m pip install --only-binary=:all: -r ingestion/boncross/requirements.txt
../boncross-env/bin/python ingestion/boncross/extract.py ../private/issue.pdf \
  --source demo --issue 2026-01 --out ../private/demo-2026-01
```

The collector should pass a stable publication ID as `--source` and an edition ID unique within that publication as `--issue`. A renamed or recompressed copy of the same edition should keep both IDs. Pass arguments as separate values. Treat PDFs as untrusted input and run the tool locally with limited privileges. Use a new output directory per run. Existing directories are refused to preserve review work.

A successful command prints a JSON report. Exit 0 means at least one candidate, 2 means no supported grid yielded a candidate or invalid CLI arguments, and 1 means a file or processing error. Check for the report before reading results.

| File | Contents |
| --- | --- |
| observations.jsonl | One [v1 observation](../../contracts/clue-observation.v1.schema.json) per candidate with pending review and unknown rights |
| evidence.jsonl | Same order and identity, plus PDF page, rectangles, original line fragments, compartment, turn and flags |
| skipped.jsonl | Diagnostics for excluded regions and unresolved cells. A row is not necessarily a single missed clue. |
| report.json | File SHA-256, source, edition, per-page counts and totals |

Positions are one-based. The slot starts at the first **letter**. Review rectangles use unrotated PDF points from the top left in the order left, top, right, bottom. Join observations and evidence by source, puzzle ID and slot. The puzzle ID includes the edition, PDF page and reading-order grid number. Replaying the same document yields the same IDs. Check grid numbering against the original before combining different layouts, repaginated files or reader versions. Reconcile conflicting readings instead of counting another copy. This tool does not perform database upserts.

## Extraction and review

1. [Geometry](geometry.py) connects short strokes and rectangles, fits repeating lattice positions, distinguishes arrowheads from elbows and joins aligned panels across narrow gutters.
2. [The reader](reader.py) assigns visible character centers to cells, detects horizontal clue separators and wider cells, and follows straight runs or explicit start arrows. It preserves Swedish letters and uses a heuristic to rejoin line-end hyphens.
3. [The CLI](extract.py) writes private files only. Review uncertain items against the PDF. Check the clue compartment, start, direction, end and crossings. A crossing read twice from the same PDF is not independent confirmation.

Prioritize flags for supplied letters (`small_letter`), `singleton`, `wide_clue`, `split_turn`, `hyphen` and `gutter`. Keep `long_answer` observations intact but exclude them from the current 1–10 cell web index. A candidate without flags can still be wrong. Respect the [source policy](../AGENTS.md). Only separately reviewed observations with documented public-index rights are eligible for publication.

Scans, picture clues, missing text layers, unusual encodings, shared clue banks and nonstandard arrow paths need other readers or manual review. Suspected mid-answer turns are skipped. Some layouts may be missed entirely. Diagnostics cover detected regions only. Do not infer recall from the number of skipped records.

## Test

```sh
../boncross-env/bin/python -m unittest discover -s ingestion/boncross -v
```

The suite generates synthetic PDFs in temporary directories. It covers split clues, arrow directions, supplied letters, unreliable answers, spreads, repeated runs, several puzzles, unsupported inputs and normalization. Keep real publications, private examples and extracted data out of Git and CI. For a new layout, annotate a separate puzzle by hand and measure exact clue, answer, direction and start matches, including misses.
