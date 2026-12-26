# Kryssklart

Svensk korsordshjälp. Välj 1–10 rutor, fyll i kända bokstäver och lägg till en valfri ledtråd. Tryck på **Hitta svaret**.

[Öppna Kryssklart](https://tursut.github.io/Kryssklart/) · [Välj ett ärende](https://github.com/Tursut/Kryssklart/issues) · [Bidra](CONTRIBUTING.md) · [Instruktioner för agenter](AGENTS.md)

## Kom igång lokalt

Använd Git, Node.js 20 eller senare med npm och Python 3. Webbplatsen och testerna fungerar utan paketinstallation. Kör från en terminal där du vill lägga din klon.

```sh
git clone https://github.com/Tursut/Kryssklart.git
cd Kryssklart
npm test
python3 -m http.server 3000 --bind 127.0.0.1 --directory docs
```

Öppna [localhost](http://127.0.0.1:3000/), välj fyra rutor och skriv **Gås runt i Mekka** i ledtrådsfältet. **Hitta svaret** ska ge KABA. Stoppa servern med Ctrl+C. Om porten är upptagen kan du byta 3000 i både kommandot och länken.

Alternativet `npm start` lyssnar på alla nätverksgränssnitt. Använd adressen ovan för lokal utveckling på enbart din dator.

Den lokala webbsidan använder den publika Supabase-tjänsten för bokstavssökningar. För helt lokal användning, kör `node standalone.mjs` i repots rot och öppna `Kryssklart.html`. Filen har hela ledtrådslexikonet och en mindre testordlista med 1 208 ord. Den gör inga nätverksanrop.

## Hitta rätt

| Jag vill … | Börja här |
| --- | --- |
| Förstå sökningen och vem som ansvarar för vad | [Arkitektur](handbook/architecture.md) |
| Ändra webbgränssnittet | [Webb](handbook/web.md) |
| Arbeta med Supabase och SQL | [Databas](database/README.md) |
| Utforska nya källor eller filformat | [Insamling](ingestion/README.md) och [källregister](handbook/data-sources.md) |
| Ta över en uppgift eller lämna en ändring | [Arbetsflöde](CONTRIBUTING.md) |
| Kontrollera en ändring | [Testhandbok](handbook/testing.md) |
| Publicera eller återställa | [Drifthandbok](handbook/deployment.md) |

**Hela `docs/` publiceras på GitHub Pages.** Projektdokumentation hör hemma i `handbook/`. Även resten av repot är offentligt. Spara privata korsordsbilder, facit och nycklar utanför repot.

## Ledtrådar

Sök med ett ord eller en hel ledtråd. Svaren måste stämma med antal rutor och alla kända bokstäver. När du ändrar bokstäverna efter sökningen uppdateras förslagen lokalt. **Sök enbart i ordlistan** gör en ny sökning på bokstavsmönstret. Den vanliga ordlistan saknar en del egennamn.

Kryssklart känner igen 112 980 sökbara formuleringar med 42 230 olika svar. Av dessa formuleringar innehåller 99 271 flera ord. De omfattar bland annat egna korsordsledtrådar, Synlex, ordförklaringar från Folkets lexikon och svenska Wiktionary samt öppna fakta från Wikidata och NobelPrize.org. 59 045 formuleringar skapas med hjälp av mallar. Flera formuleringar kan gälla samma uppgift. Antalet ledtrådar mäter inte hur många verkliga korsord som går att lösa.

Se [källor och anvisningar för fraser](database/fraser/README.md) och [faktatabeller och Wiktionary](database/fakta/README.md). Kör `node database/fakta/kontroll.mjs` för att slå upp och räkna alla normaliserade formuleringar. Uppslagningen använder inga AI-tjänster. Den kan missa nya formuleringar, och automatiskt framtagna svar kan vara felaktiga.

Webbläsaren hämtar fasta filer vid behov. Varken ledtråden eller svaren skickas till Supabase eller Mixpanel. Vid okänd ledtråd visas träffar på bokstavsmönstret med en förklaring. Om en känd ledtråd kräver en annan längd visas möjliga längder som bevarar ifyllda bokstäver.

Prova **GÅS RUNT I MEKKA** med fyra rutor. Svaret KABA finns i korsordsledtrådarna trots att det saknas i den vanliga ordlistan.

Prova **LEK** med fyra rutor och S först. Förslagen är SPEL och SKOJ. Fyll i P i andra rutan så återstår SPEL.

## Inmatning

- Fem rutor visas från början. Vid förkortning rensas borttagna positioner.
- Skriv direkt i valfri ruta. Mellanslag och frågetecken hoppar över en okänd position. Flytta med piltangenterna. Backsteg i en tom ruta tar dig till föregående ruta.
- Klistra in exempelvis `A?G??` i första rutan. Ett mönster med flera tecken i första rutan anger hela ordets längd. Punkt, understreck och bindestreck fungerar också som tomma rutor.
- Enter söker. Utan bokstäver visas ett urval för vald längd. Resultaten visas tolv i taget och grönt markerar kända positioner.
- **Nytt ord** rensar ledtråden och återställer fem tomma rutor.

## Ordlista och databas

Webbplatsen söker i 313 912 ordformer på 1–10 bokstäver. Vi har normaliserat och slagit ihop dubbletter, utelämnat bland annat flerordsuttryck och särskilt taggade egennamn och kopplat på medelfrekvens för romaner, tidningar och webbforum. Ordningen är grundformer först, därefter böjningar, med högre frekvens först inom respektive grupp. Sökningen använder ingen AI.

Orddata från Språkbanken under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.sv).

- Språkbanken (2017). [SALDOs morfologi](https://doi.org/10.23695/agcm-ny22).
- Zechner, Niklas (2025). [Frekvenslexikonet Flex](https://doi.org/10.23695/7kq9-6n10).

Se [databasens instruktioner](database/README.md) för import och kontroll. Webbplatsen använder Supabases publicerbara nyckel i `docs/search.js`. Servern kontrollerar sökmönstret och returnerar högst tolv ord per anrop. Vid nätverksfel visas ett felmeddelande. Den lilla testordlistan används bara i offlinefilen och testerna.

## Sökanalys

Den publicerade webbplatsen mäter sökflödet med [Mixpanel i EU](https://docs.mixpanel.com/docs/privacy/eu-residency). [Mätplanen](AGENTS.md) beskriver de sju händelserna. Vi skickar inga ord, sökmönster eller svar till Mixpanel. SDK:t använder ett nytt ID per sidladdning. Webbläsare med Do Not Track eller Global Privacy Control undantas. Ingen dialog visas.

För att följa andelen egna sökningar som visar minst en träff i Mixpanel Insights, använd **totalt antal händelser** under samma period, med filtret `is_example = false` på båda serierna.

- A räknar `search_results_viewed` med `result_count > 0`.
- B räknar `search_submitted`.
- Visa `100 * A / B` i procent. Vid noll sökningar saknas mätvärde.

Måttet visar om besökaren fick förslag. Det säger inte om ett förslag löste korsordet. Sökningar som avbryts eller misslyckas ingår i nämnaren. Unika ID:n är inte ett mått på unika personer.

SDK:t är förbyggt. Vid en SDK-uppdatering, kontrollera versionslåset och kör `npm ci` samt `npm run bundle-mixpanel`. Publicera den genererade filen och dess licens tillsammans med ändringen.
