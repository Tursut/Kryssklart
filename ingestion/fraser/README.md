# Multiword crossword clues

This initial selection includes short definitions originally written for dictionaries. Each wording variant counts as a separate lookup. The editorial index does not automatically ingest visitor queries. [Search statistics](../../database/analytics/README.md) are stored separately.

## Add a clue

Add one line per answer to the private, Git-ignored file `ingestion/fraser/egna.tsv`. Write the answer in 1–10 uppercase Swedish letters, a tab, then one or more phrases separated by `|`. Multiple answers may share a clue. Use original wording or material cleared for publication. The project owner supplied the Mekka example. Other variants are editorial suggestions. List alternate spellings such as Mecka and Mekka explicitly.

Rebuild the files below, then run `node --test` and `node web/standalone.mjs` in the repository root. Check both matching and conflicting letters. Answers may include proper names missing from SALDO. They do not automatically enter the database for letter-only search.

## Sources and licenses

- [Folkets lexikon](https://folkets-lexikon.csc.kth.se/folkets/om.html), KTH and contributors, Swedish–English edition dated 2024-12-14. We selected, split and normalized Swedish multiword definitions and indexed them with headwords as answers. The separate adaptation in `database/input/definitions.js` retains the source's [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/) license. Preserve attribution, modification notes and license when redistributing.
- [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) provides structured data under CC0. Queries fetch countries and capitals along with element names, symbols and atomic numbers. The build inserts selected facts into Swedish templates, removes spaces and some accents from city names and omits some historical and ambiguous entries. Review changes before publishing.
- `database/input/phrases.js` contains custom clues and templated facts. Exact matches take priority. See the [facts and definitions guide](../fakta/README.md) for the other lookup stages.

## Build from source

Use a separate working directory with Python 3.10 or later and curl. Set the path to your checkout. The build downloads source data. The app never contacts these sources during searches.

```sh
sources=/path/to/Kryssklart/ingestion/fraser
curl -fsSL https://folkets-lexikon.csc.kth.se/folkets/folkets_sv_en_public.xml -o folkets_sv_en_public.xml
for name in capitals elements; do
  curl -fsSL -A 'Kryssklart/1.0 (https://github.com/Tursut/Kryssklart)' \
    --get --data-urlencode "query@$sources/$name.rq" --data format=json \
    https://query.wikidata.org/sparql -o "$name.json"
done
python3 "$sources/bygg.py"
```

Wikidata and dictionaries change over time. The initial selection used the following SHA-256 checksums.

```text
b4b135e9f0e540e259c8c5363248541f095533d4a1f1443e3f559c3410b7674f  folkets_sv_en_public.xml
23082bda6ce2493fc146cd24ab11612e9834af60ff8ccd1e831f551d3808783a  capitals.json
f891982b4aafebe5760db5e719737725cb48427cc45d2ce5a9fcb99a8420a719  elements.json
```
