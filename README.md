# Kryssklart

Första versionen av en svensk korsordshjälp. Välj 1–10 rutor, fyll i kända bokstäver och tryck på **Hitta svaret**. Sidan skickar mönstret och sidans startposition till Supabase. Sökfunktionen läser ordlistan utan att skriva någon sökhistorik.

## GitHub Pages

[Öppna Kryssklart](https://tursut.github.io/Kryssklart/)

Källkoden finns på `main`. GitHub Pages visar rotmappen på grenen `gh-pages`, som bara innehåller filerna från `docs/`. Filerna har relativa sökvägar och behöver inget byggsteg.

### Publicera en uppdatering

Använd det personliga GitHub-kontot **Tursut** med HTTPS-adressen `https://github.com/Tursut/Kryssklart.git` som `origin`. Kör testerna och skicka dina ändringar till `main`. Kör sedan `npm run deploy` för att publicera den senaste versionen av `docs/` från GitHub. Skriptet kräver Git och Node.js. Lokala ändringar som ännu inte skickats till GitHub kommer inte med.

GitHub bygger sidan automatiskt vid ändringar på `gh-pages`. Följ publiceringen under [Actions](https://github.com/Tursut/Kryssklart/actions).

## Prova lokalt

Kör `node standalone.mjs` och öppna **Kryssklart.html** direkt i en webbläsare med JavaScript aktiverat. Offlinefilen använder en liten testordlista med 1 208 ord och gör inga nätverksanrop.

För att arbeta med källfilerna, kör följande i projektmappen med Python 3 installerat.

```sh
python3 -m http.server 3000 --bind 127.0.0.1 --directory docs
```

Öppna [localhost på port 3000](http://127.0.0.1:3000/). Det går också att använda `npm start` för att lyssna på alla nätverksgränssnitt. Inga npm-paket behöver installeras.

Kör `node --test` för enhetstester och `node standalone.mjs` för att bygga om den fristående HTML-filen efter en ändring. Node.js 20 eller senare rekommenderas.

## Inmatning

- Fem rutor visas från början. Vid förkortning rensas borttagna positioner.
- Skriv direkt i valfri ruta. Mellanslag och frågetecken hoppar över en okänd position. Flytta med piltangenterna. Backsteg i en tom ruta tar dig till föregående ruta.
- Klistra in exempelvis `A?G??` i första rutan. Ett mönster med flera tecken i första rutan anger hela ordets längd. Punkt, understreck och bindestreck fungerar också som tomma rutor.
- Enter söker. Utan bokstäver visas ett urval för vald längd. Resultaten visas tolv i taget och grönt markerar kända positioner.
- **Nytt ord** återställer fem tomma rutor.

## Ordlista och databas

Webbplatsen söker i 313 912 ordformer på 1–10 bokstäver. Vi har normaliserat och slagit ihop dubbletter, utelämnat bland annat flerordsuttryck och särskilt taggade egennamn och kopplat på medelfrekvens för romaner, tidningar och webbforum. Ordningen är grundformer först, därefter böjningar, med högre frekvens först inom respektive grupp. Sökningen använder varken ledtrådar eller AI.

Orddata från Språkbanken under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.sv).

- Språkbanken (2017). [SALDOs morfologi](https://doi.org/10.23695/agcm-ny22).
- Zechner, Niklas (2025). [Frekvenslexikonet Flex](https://doi.org/10.23695/7kq9-6n10).

Se [databasens instruktioner](database/README.md) för import och kontroll. Webbplatsen använder Supabases publicerbara nyckel i `docs/search.js`. Servern kontrollerar sökmönstret och returnerar högst tolv ord per anrop. Vid nätverksfel visas ett felmeddelande. Den lilla testordlistan används bara i offlinefilen och testerna.

## Kontroller

Enhetstester finns i `test/match.test.js`. För en manuell kontroll av gränssnittet, prova följande.

1. Välj tre rutor. Skriv B och K med en tom position i mitten. Kontrollera att BOK finns bland träffarna.
2. Öka till åtta rutor, skriv i den sista, minska till tre och öka igen. De tre första rutorna ska behållas och den sista vara tom. Prova snabba byten och systemets inställning för minskad rörelse.
3. Prova `ÄP?LE`, `?ÅT`, `Ö?A` och `ZZZZZ`. Kontrollera att inga förslag bryter mot mönstret och att sista sökningen ger ett tydligt tomläge.
4. Välj tio rutor på en smal skärm och skriv KANELBULLE. Kontrollera att inget behöver rullas i sidled. Återställ med Nytt ord.

## Sökanalys

Den publicerade webbplatsen mäter sökflödet med [Mixpanel i EU](https://docs.mixpanel.com/docs/privacy/eu-residency). [Mätplanen](AGENTS.md) beskriver de sju händelserna. Vi skickar inga ord, sökmönster eller svar till Mixpanel. SDK:t använder ett nytt ID per sidladdning. Webbläsare med Do Not Track eller Global Privacy Control undantas. Ingen dialog visas.

För att följa andelen egna sökningar som visar minst en träff i Mixpanel Insights, använd **totalt antal händelser** under samma period, med filtret `is_example = false` på båda serierna.

- A räknar `search_results_viewed` med `result_count > 0`.
- B räknar `search_submitted`.
- Visa `100 * A / B` i procent. Vid noll sökningar saknas mätvärde.

Måttet visar om besökaren fick förslag. Det säger inte om ett förslag löste korsordet. Sökningar som avbryts eller misslyckas ingår i nämnaren. Unika ID:n är inte ett mått på unika personer.

SDK:t är förbyggt. Vid en SDK-uppdatering, kontrollera versionslåset och kör `npm ci` samt `npm run bundle-mixpanel`. Publicera den genererade filen och dess licens tillsammans med ändringen.
