# Word sources and synonyms

Use a working directory outside the repository. Follow the [database guide](../../database/README.md) for SALDO and Flex source links, licenses and verification. With Python 3 and lxml installed, run the extractor from the directory containing `saldom.xml` and `flex.csv.zip`.

```sh
python3 /path/to/Kryssklart/ingestion/words/extrahera.py
```

The result is the [word list handoff](../../contracts/README.md#word-list-to-database). Generating it makes no database changes.

## Rebuild the synonym index

Download [synpairs.xml from Folkets synonymlexikon](https://folkets-lexikon.csc.kth.se/lexikon/synpairs.xml) and put it next to `data.tsv` in the working directory. Run the following command there.

```sh
python3 /path/to/Kryssklart/ingestion/words/ledtradar.py
```

The script generates `web/public/synlex.js` without changing the database. It normalizes case and spacing, merges duplicates, keeps answers found in `data.tsv` and ranks them by Synlex ratings. A few entries use manually selected answers. Preserve the copyright, terms and modification notice in the distributed file. The 2020-02-22 version of `synpairs.xml` has SHA-256 `6dad0c2fe58b909fbf2999512017b0008a0e09ad84dd595995f6388ca96ad147`.

## Build the long-word module

Use the same inputs and working directory as for the original extractor. Run `python3 /path/to/Kryssklart/ingestion/words/long_words.py` to create web/public/long-words.js. This separate module contains 520,194 forms of length 11–21, ordered by base status, rounded average frequency and alphabetical tie break. It leaves data.tsv and the database unchanged. Preserve both Språkbanken credits and CC BY 4.0 links in the app.
