# Webbens arbetsregler

[Gemensamma agentinstruktioner](../AGENTS.md) · [Testfall](testing.md) · [Publicering](deployment.md)

## Hitta rätt fil

| Uppgift | Börja i |
| --- | --- |
| Struktur, typografi, rörelse och smala skärmar | [index.html](../docs/index.html) och [style.css](../docs/style.css) |
| Fokus, klistra in, återställning och laddningslägen | [app.js](../docs/app.js) |
| Sökregler och längdförslag | [match.js](../docs/match.js) och [clues.js](../docs/clues.js) |
| Sidindelning och svar från databasen | [search.js](../docs/search.js) |
| Händelser och integritet | [metrics.js](../docs/metrics.js) och [mätplanen](../AGENTS.md#mätplan) |
| Fristående HTML | [standalone.mjs](../standalone.mjs) |

## Bevara användarflödet

- Rutorna kommer först. Ledtråden är frivillig och visas centrerad med versaler. Enbart kända bokstäver ska räcka. Undvik nya obligatoriska steg.
- Behåll svenska tecken, tangentbordsstyrning och tydlig fokusmarkering. Kontrollera tio rutor på en smal skärm och minskad rörelse.
- Låt ett senare sökförsök vinna över ett äldre svar. Visa olika besked för tomt resultat, fel längd och nätverksfel.
- Ändra lexikonens källor och bygg om filerna enligt [källregistret](data-sources.md). Undvik manuella ändringar av genererade tabeller och SDK-filer.
- Använd relativa sökvägar. Pages ligger under `/Kryssklart/`. Kontrollera även att nya moduler fungerar i offlinebygget, som sätter ihop filer explicit.

Placera instruktioner här, utanför `docs/`. Rotens `AGENTS.md` hänvisar hit för varje webbuppgift.
