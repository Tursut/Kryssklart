# Automatiska kontroller i GitHub Actions

[Arbetsflödet](../.github/workflows/ci.yml) kör jobbet **Tester och offlinebygge** för pull requests till `main` och efter push till `main`. En ny körning för samma PR eller gren ersätter en pågående körning. Arbetsflödet använder Ubuntu 24.04, Node.js 24 och Google Chrome. Det har läsrättighet till innehållet, använder inga produktionshemligheter och publicerar inget.

## Kör samma steg lokalt

Kör i repots rot med Node.js 24, npm och Google Chrome. De två första stegen fungerar utan installerade npm-paket.

```sh
npm test
node database/fakta/kontroll.mjs
npm ci --ignore-scripts --no-audit --no-fund
npm run test:browser
```

`npm ci` ersätter lokala paket i `node_modules/`. Det sista steget bygger om den lokala filen `Kryssklart.html` och kör [webbläsarprovet](../checks/browser.mjs). Om du använder Chromium kan du ange sökvägen till den körbara filen, exempelvis `CHROME_PATH=/usr/bin/chromium npm run test:browser` i ett Linux-skal.

## Vad krävs för grönt?

1. Node-testerna går igenom.
2. Ledtrådskontrollen hittar de indexerade formuleringarna och validerar nycklar och svar. Antalet ord är information, inte ett mått på träffsäkerhet.
3. Offlinefilen byggs från källorna. Playwright provar webbplatsens lokala filer under `/Kryssklart/` och den genererade HTML-koden vid 360 och 1280 px. Gås runt i Mekka ska ge KABA med fyra rutor. Sidan ska rymmas i bredd och **Nytt ord** återställa fem tomma rutor och rensa ledtråden. Testet avvisar externa anrop.

Webbläsarprovet använder inga riktiga sökningar i Supabase. Behörigheter i databasen, skarp publicering och leverans av statistik kräver egna kontroller när de berörs.

## Om en kontroll misslyckas

Öppna **Checks** i din pull request eller [Actions](https://github.com/Tursut/Kryssklart/actions/workflows/ci.yml) och välj den senaste körningen för rätt commit. Läs första felande steget. Kör om det lokalt, rätta på samma gren och pusha ändringen. Vid installationsfel, kontrollera npm-loggen och låsfilen. Vid fel i webbläsarprovet, kontrollera vilken version och bredd som loggades sist. Prova sökningen manuellt och kontrollera eventuella nya filtyper eller sökvägar i testets lokala filhantering.

En grön körning ersätter inte granskning. GitHubs grenregler avgör om en röd kontroll blockerar sammanslagning tekniskt.
