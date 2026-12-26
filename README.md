# Kryssklart

Första versionen av en svensk korsordshjälp. Välj 1–10 rutor, fyll i kända bokstäver och tryck på **Hitta svaret**. All sökning sker direkt i webbläsaren. Appen lagrar inga sökningar och gör inga externa anrop.

## GitHub Pages

[Öppna Kryssklart](https://tursut.github.io/Kryssklart/)

GitHub Pages publicerar mappen `/docs` från grenen `main`. Ändringar i den mappen publiceras automatiskt när de läggs på `main`. Filerna använder relativa sökvägar så att allt fungerar under `/Kryssklart/`. Ingen separat byggprocess behövs.

## Prova lokalt

Kör `node standalone.mjs` och öppna **Kryssklart.html** direkt i en webbläsare med JavaScript aktiverat. Den filen innehåller hela appen inklusive grafik och ord.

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

## Avgränsning

I `docs/words.js` finns ett manuellt sammanställt urval av 1 208 ord och ordformer för gränssnittstester. Listan är ofullständig och saknar frekvensdata. Ordningen följer testlistan. En utebliven träff säger därför inget säkert om huruvida ordet finns i svenskan.

`docs/match.js` normaliserar NFC och svenska versaler och matchar längd samt varje känd position exakt. `docs/app.js` hanterar inmatning och resultat. Ordlistan kan bytas ut separat. Databas, ledtrådar och AI ligger utanför den här versionen.

## Kontroller

Enhetstester finns i `test/match.test.js`. För en manuell kontroll av gränssnittet, prova följande.

1. Välj tre rutor. Skriv B och K med en tom position i mitten. Kontrollera att BOK finns bland träffarna.
2. Öka till åtta rutor, skriv i den sista, minska till tre och öka igen. De tre första rutorna ska behållas och den sista vara tom. Prova snabba byten och systemets inställning för minskad rörelse.
3. Prova `ÄP?LE`, `?ÅT`, `Ö?A` och `ZZZZZ`. Kontrollera att inga förslag bryter mot mönstret och att sista sökningen ger ett tydligt tomläge.
4. Välj tio rutor på en smal skärm och skriv KANELBULLE. Kontrollera att inget behöver rullas i sidled. Återställ med Nytt ord.
