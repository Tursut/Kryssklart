# Flerordiga korsordsledtrådar

Det här är ett första urval. Korta ordförklaringar är inte nödvändigtvis skrivna för korsord. Varianter av en ledtråd räknas som egna uppslag. Det finns ingen automatisk insamling från besökare eller korsordssajter.

## Lägg till en ledtråd

Lägg en rad i `egna.tsv` för varje svar. Skriv svaret med 1–10 versaler A–Ö, sedan en tabb och sedan en eller flera fraser åtskilda med `|`. Samma ledtråd får stå vid flera svar. Använd egna formuleringar eller material som får publiceras. Exemplet om Mekka kommer från projektägaren. Övriga varianter är redaktionella förslag. Stavningsvarianter som Mecka och Mekka listas uttryckligen.

Bygg om filerna enligt nedan och kör `node --test` och `node standalone.mjs` i projektmappen. Kontrollera både passande och motstridiga bokstäver. Svaren får omfatta egennamn som inte finns i SALDO. De läggs inte automatiskt till i databasen för ren bokstavssökning.

## Källor och licenser

- [Folkets lexikon](https://folkets-lexikon.csc.kth.se/folkets/om.html), KTH och bidragsgivare, svensk-engelska utgåvan 2024-12-14. Svenska flerordiga förklaringar har valts ut, delats, normaliserats och indexerats med uppslagsord som svar. Denna separata bearbetning i `docs/definitions.js` distribueras liksom källan under [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/). Behåll källhänvisning, ändringsbeskrivning och licens vid spridning.
- [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing), strukturerade data under CC0. Frågorna i denna mapp hämtar länder med huvudstäder samt namn, symboler och atomnummer för grundämnen. Bygget använder ett urval av dessa fakta i svenska meningsmallar. Mellanslag och vissa accenter tas bort i stadsnamn. Ett antal historiska och tvetydiga uppslag utelämnas. Granska ändringar innan en ny version publiceras.
- `docs/phrases.js` innehåller de egna ledtrådarna och faktamallarna. Vid en exakt träff prioriteras dessa. Övriga flerordsfrågor slås upp i både Synlex och ordförklaringarna. Frågor på ett ord använder enbart Synlex.

## Bygg från källor

Kör i en separat arbetsmapp med Python 3.10 eller senare. Ersätt sökvägen med projektets faktiska sökväg. Hämtningen sker vid byggtillfället. Inga anrop till datakällorna görs från appen.

```sh
kallor=/sökväg/till/kryssklart/database/fraser
curl -fsSL https://folkets-lexikon.csc.kth.se/folkets/folkets_sv_en_public.xml -o folkets_sv_en_public.xml
for namn in capitals elements; do
  curl -fsSL -A 'Kryssklart/1.0 (https://github.com/Tursut/Kryssklart)' \
    --get --data-urlencode "query@$kallor/$namn.rq" --data format=json \
    https://query.wikidata.org/sparql -o "$namn.json"
done
python3 "$kallor/bygg.py"
```

Wikidata och ordlistor kan uppdateras. Kontrollsummor för det första urvalet (SHA-256) följer nedan.

```
b4b135e9f0e540e259c8c5363248541f095533d4a1f1443e3f559c3410b7674f  folkets_sv_en_public.xml
23082bda6ce2493fc146cd24ab11612e9834af60ff8ccd1e831f551d3808783a  capitals.json
f891982b4aafebe5760db5e719737725cb48427cc45d2ce5a9fcb99a8420a719  elements.json
```
