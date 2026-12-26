# Faktaledtrådar och ordförklaringar

Uppdateringen körs lokalt. En publicering innehåller bara de färdiga tabellerna. Webbplatsen slår upp ledtråden i webbläsaren och skickar inga frågor till datakällorna.

## Källor och urval

- [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) under CC0. Frågorna i denna katalog hämtar svenska etiketter för litterära verk och författare, regi, album, orter i kommuner och städer vid floder. Vi kräver en koppling till den svenska Wikipedia-artikeln för verken. Flodkopplingen P206 anger närhet till ett vattendrag. Därför använder vi ”vid”. Namn på tätorter kan förekomma i flera kommuner. Förorter och tätorter som sträcker sig över kommungränser kan ge flera svar.
- [NobelPrize.org](https://www.nobelprize.org/about/terms-of-use-for-api-nobelprize-org-and-data-nobelprize-org/) under CC0 med tjänstens villkor. Vi använder prisår, kategori och efternamn för utvalda personpristagare 1901–2025. Organisationer utan efternamn och svar längre än tio bokstäver ingår inte. Ekonomipriset har egna ledtrådar.
- [Svenska Wiktionarys bidragsgivare](https://sv.wiktionary.org/) via [Wikimedia-dumpen](https://dumps.wikimedia.org/svwiktionary/). Underlaget för första versionen är från december 2026. Vi väljer korta svenska förklaringar och tar bort formatering, böjningsmallar, hänvisningar, vissa stilmarkörer, långa och ofullständiga texter. Efter normalisering blir definitionen nyckel och uppslagsordet svar. Originalet och den bearbetade tabellen `docs/wiktionary.js` distribueras under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.sv). Varje svar i gemener är originalsidans titel. Under ”Om ordlistan och statistik” länkas berörda artiklar med historik. Behåll källhänvisningar, ändringsbeskrivning och licens vid spridning.

## Hur svaren tas fram

`bygg.py` väljer efternamn för författare och regissörer, förenklar stavningen av namn för svenska korsordsrutor och begränsar stora svarsmängder. Svenska Å, Ä och Ö bevaras. En titel kan ha flera upphovspersoner eller versioner. Uppslag med samma namn kan därför ge flera svar. Automatiskt identifierade efternamn och maskinellt filtrerade definitioner kan bli fel. `komplement.tsv` kompletterar urvalet med enstaka redaktionella uppgifter. Kända namnrättelser ligger i `surname` i byggskriptet.

Mallarna i `docs/clues.js` återanvänder uppgifter från `docs/facts.js`. ”Skrev Röda rummet” och ”Författare till Röda rummet” räknas som två formuleringar för samma koppling. Egna korsordsuttryck prioriteras, därefter matchande faktamallar. Synlex, Folkets lexikon och Wiktionary kompletterar varandra. Bara exakta uppslag efter normalisering stöds. Kontroll av bokstäver och antal rutor gäller alla träffar.

## Uppdatering

Kör från en arbetsmapp utanför projektet med Python 3.10+, lxml, curl och Node 20+. Ersätt sökvägen med sökvägen till projektet. Första hämtningen skapar en lokal kopia av källorna. Nästa körning använder kopian om du inte anger `--refresh` till `hamta.py`. En avbruten eller ogiltig hämtning skriver inte över en tidigare källfil.

```sh
projekt=/sökväg/till/kryssklart
kallor="$projekt/database/fakta"
python3 "$kallor/hamta.py"
python3 "$kallor/las_wiktionary.py"
python3 "$kallor/ord.py"
python3 "$kallor/bygg.py"
cd "$projekt"
node database/fakta/kontroll.mjs
node --test
node standalone.mjs
```

`kallor.sha256` identifierar exakt de råfiler vi använde. Wikidata kan ändra radordningen mellan hämtningar. Bygget sorterar nycklar och svar. Kontrollera diffen, källhänvisningar och exempel manuellt före publicering. Uppdatera kontrollsummorna när ett nytt urval godkänns. Ingen automatisk publicering sker från dessa skript.
