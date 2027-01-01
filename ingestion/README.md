# Collecting crossword data

[Working rules](AGENTS.md) · [Sources and existing build scripts](../handbook/data-sources.md) · [Proposed expansion](https://github.com/Tursut/Kryssklart/issues/8)

## Directory map

| Path | Responsibility |
| --- | --- |
| [boncross/](boncross/README.md) | Read native solution PDFs into private v1 candidates and review evidence |
| [words/](words/README.md) | Extract SALDO and Flex into the database input file and build the Synlex index |
| [fraser/](fraser/README.md) | Compile editorial clues, fact phrases and definitions |
| [fakta/](fakta/README.md) | Build and validate fact and Wiktionary indexes |

The [shared contracts](../contracts/README.md) describe both current outputs and the v1 handoff for puzzle parsers. Work with source files outside the repository. Create the ignored directory `database/input` and supply the private source files before rebuilding. Generators write to ignored `database/input/`. Follow the [Supabase import](../database/search/README.md). Previously published table headers refer to the former `database/` paths. The original snapshots stay intact until the next regeneration updates those comments.

## Current tasks

- **Add an original answer.** Follow the [phrase guide](fraser/README.md). One line in `ingestion/fraser/egna.tsv` can define several phrases for one answer. Rebuild in a separate checkout and test matching and conflicting letters.
- **Update words or facts.** Choose the relevant [source](../handbook/data-sources.md), use versioned inputs and inspect the diff. A source update can affect many generated files.
- **Explore a new source.** Use the [data source issue template](https://github.com/Tursut/Kryssklart/issues/new/choose). Start with a small sample and record permitted uses.

## Designing a new parser

Plan one reader per format. CSV and JSON may already contain one pair per record. PDFs, screenshots and photos often require grid detection, arrow interpretation, split clue cells and crossing checks. Start with a small, original drawing and known answers. Record which page and cell produced each reading so a reviewer can trace it back.

The following **synthetic test case** illustrates a proposed workflow. See the [v1 example](../contracts/examples/observation.json) for the corresponding record shape.

| Source ID | Puzzle ID | Position | Clue | Answer | Expected outcome |
| --- | --- | --- | --- | --- | --- |
| demo | 01 | 2,3 across | Husdjur | KATT | New observation |
| demo | 01 | 2,3 across | Husdjur | KATT | Duplicate, count once |
| demo | 02 | 1,4 down | Husdjur | KATT | Additional observation |
| demo | 02 | 4,1 across | Husdjur | HUND | Keep as an alternative |
| demo | 03 | 1,1 across | Husdjur | K?TT | Manual review |

With verified letters and permission, expect three observations of two distinct pairs. Processing the file again should leave those counts unchanged. Conflicting readings of the same position need review. Different positions can legitimately supply different answers for the same clue.

## Evaluating an experiment

Report input rows, unique puzzles, duplicates, errors, new pairs and impact on [independent test puzzles](../handbook/testing.md#evaluating-clues). Describe the manual accuracy check. Record time and cost per puzzle when relevant. Each future parser should include a README with a reproducible command, sample input and expected output.

## Validate and import a delivery

Validate local extraction directories with [the batch loader](batches/load.py). See [private puzzle imports](../database/observations/README.md) for staging, replay, review and withdrawal. Every new reading starts pending with unknown rights.
