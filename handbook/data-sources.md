# Data source register

[Ingestion](../ingestion/README.md) · [Testing](testing.md)

Each guide lists terms, transformations and build commands. Verify the terms for the actual version you plan to use. Preserve attribution in both the website and offline file.

| Source | Use and output | Terms and build instructions |
| --- | --- | --- |
| Språkbanken SALDO and Flex | Word forms and frequency via `data.tsv` into Supabase | [CC BY 4.0 and import](../database/README.md) |
| KTH Synlex | Swedish synonyms in `database/input/synlex.js` | [Synlex terms and processing](../ingestion/words/README.md#rebuild-the-synonym-index). Retain the copyright notice. |
| Original phrases and Wikidata | Custom clues, capitals and elements in `database/input/phrases.js` | [Phrase guide](../ingestion/fraser/README.md). Wikidata structured data is CC0. Verify original contributions separately. |
| Folkets lexikon | Definitions in `database/input/definitions.js` | [CC BY-SA 2.5 and build steps](../ingestion/fraser/README.md) |
| Wikidata and NobelPrize.org | Factual relationships in `database/input/facts.js` | [CC0 and service terms](../ingestion/fakta/README.md) |
| Swedish Wiktionary | Definitions in `database/input/wiktionary.js` | [CC BY-SA 4.0 and build steps](../ingestion/fakta/README.md) |

## Before adding a source

Record the owner, source ID, URL, version or retrieval date, provenance, license link or permission, attribution and redistribution conditions. Describe the transformations, destination and how to remove that source's entries. Explain how to verify permission without publishing private correspondence.

Free access alone does not establish permission to collect automatically or redistribute. Check the terms for derived files too. Every visitor can download the tables from Pages and the offline build.

## Reproducing a comparison

Save checksums for approved source files. Compare pair counts before and after normalization. Track searchable formulations, distinct answers and independent puzzle observations separately. See [evaluating clues](testing.md#evaluating-clues).
