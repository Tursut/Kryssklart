# Arkitektur och ansvar

[Start](../README.md) · [Arbetsflöde](../CONTRIBUTING.md) · [Beslut](decisions/README.md)

Kryssklart hjälper användaren med en svensk ledtråd, ett bokstavsmönster eller båda. Rutor och längd är hårda villkor. Appen ska gå att använda även om analysen är blockerad.

## Vad händer vid en sökning?

```mermaid
flowchart TD
  A[Rutor och valfri ledtråd] --> B{Finns ledtråden lokalt?}
  B -->|Ja| C[Filtrera förslag med rutorna]
  C --> D[Visa svar eller föreslå annan längd]
  B -->|Nej eller tom| E[Sök på bokstavsmönstret]
  D -->|Användaren väljer enbart ordlistan| E
  E --> F[Supabase för webben]
  E --> G[Liten testordlista för offlinefilen]
```

[app.js](../docs/app.js) samordnar inmatning och svar. [match.js](../docs/match.js) normaliserar mönster och ledtrådar. [clues.js](../docs/clues.js) läser statiska tabeller vid behov. Om tabeller saknas kan webben visa en förklaring och gå vidare med bokstäverna. En känd ledtråd med fel längd får ett eget svarsläge.

## Tre ansvarsområden

| Område | Äger i dag | Gräns mot andra områden |
| --- | --- | --- |
| [Webb](web.md) | Gränssnitt, söklogik, analys och offlinebygge | Läser tabeller och anropar sökfunktionen. |
| [Databas](../database/README.md) | SQL, tabellrättigheter och import till Postgres | Levererar ord och totalantal för ett mönster. |
| [Insamling](../ingestion/README.md) | Urval, licenser, källbearbetning och kvalitet | Levererar orddata eller granskade tabeller för webben. |

Koden för flera källor ligger ännu under `database/`. Tabellen beskriver ansvar även innan katalogerna delas upp. Samordna i samma ärende när exempelvis en ny tabell kräver ändringar av både läsaren och offlinebygget.

## Gränssnitt som finns

- **Bokstäver.** [search.js](../docs/search.js) skickar ett POST-anrop till `/rest/v1/rpc/kryssklart_sok`. Exempel på kropp är `{"monster":"B?K","start_rad":0}`. En sida innehåller `total` och `words`. Högst tolv matchande ord returneras, nästa sida börjar på 12. [SQL-funktionen](../database/03-sok.sql) validerar även på serversidan.
- **Ledtrådar.** Sökningen efter en normaliserad ledtråd sker i webbläsaren. Flera svar får dela ledtråd. Filer som hämtas har fasta adresser. Se [källregister](data-sources.md) för hur tabellerna byggs.
- **Statistik.** [Mätplanen](../AGENTS.md#mätplan) beskriver händelserna. Mixpanel ska inte få söktext, svar eller mönster. En visad träff säger inget om facit.

## Kommande arbete

[Förslag #8](https://github.com/Tursut/Kryssklart/issues/8) omfattar bland annat gemensamma dataformat, automatisk testning och bildtolkning. `ingestion/` innehåller i denna etapp instruktioner. Det finns ännu ingen gemensam bildparser, automatisk granskningskö eller databas för inskickade korsord. Ändringar av publika dataflöden behöver ett separat beslut med testfall.
