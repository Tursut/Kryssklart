# Fact-based clues and definitions

Build the tables locally. Publish only the finished tables. The website looks up clues in the browser without sending queries to the original sources.

## Sources and selection

- [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) provides structured data under CC0. Queries retrieve Swedish labels for literary works and authors, directors, albums, towns within municipalities and cities near rivers. Works must link to Swedish Wikipedia. Property P206 indicates proximity to water, hence the wording “vid”. Town names can recur across municipalities. Suburbs and towns crossing municipal boundaries may yield several answers.
- [NobelPrize.org](https://www.nobelprize.org/about/terms-of-use-for-api-nobelprize-org-and-data-nobelprize-org/) provides data under CC0 with service terms. We use award year, category and surname for selected individual laureates from 1901–2025. We exclude organizations without a surname and answers longer than ten letters. The economics prize has its own clues.
- [Swedish Wiktionary contributors](https://sv.wiktionary.org/) via the [Wikimedia dump](https://dumps.wikimedia.org/svwiktionary/). The initial snapshot dates from December 2026. We select short Swedish definitions, strip formatting, inflection templates, references and selected style labels, and remove long or incomplete entries. The normalized definition becomes the lookup key and the headword becomes the answer. The source and derived `database/input/wiktionary.js` table are distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Each lowercase answer is the original page title. **Om ordlistan och statistik** links to the relevant articles and their histories. Preserve attribution, modification notes and license when redistributing.

## How answers are generated

`bygg.py` selects author and director surnames, simplifies names for Swedish crossword grids, preserves Å, Ä and Ö and limits large result sets. Different authors or versions may share a title. Automatic surname extraction and definition filtering can produce errors. The file `komplement.tsv` adds editorial entries. The build script's `surname` mapping contains known corrections.

Templates in `database/clues.js` reuse facts from `database/input/facts.js`. “Skrev Röda rummet” and “Författare till Röda rummet” count as two formulations of one relationship. Custom phrases take priority, followed by matching fact templates. Synlex, Folkets lexikon and Wiktionary supplement them. Lookups require an exact match after normalization. Every answer must match the length and known letters.

## Update the tables

Run from a directory outside the checkout with Python 3.10+, lxml, curl and Node.js 20+. Set the project path below. The first download caches local copies of the sources. Later runs reuse them unless you pass `--refresh` to `hamta.py`. Failed or invalid downloads leave earlier files intact.

```sh
project=/path/to/Kryssklart
sources="$project/ingestion/fakta"
python3 "$sources/hamta.py"
python3 "$sources/las_wiktionary.py"
python3 "$sources/ord.py"
python3 "$sources/bygg.py"
cd "$project"
node ingestion/fakta/kontroll.mjs
node --test
node web/standalone.mjs
```

[kallor.sha256](kallor.sha256) identifies the exact inputs used. Wikidata row order may change between downloads. The build sorts keys and answers. Review the diff, attribution and examples before release. Update checksums when approving a new selection. These scripts do not publish automatically.
