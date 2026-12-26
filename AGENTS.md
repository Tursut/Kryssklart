# Mixpanel i Kryssklart

## Innan du ändrar mätningen

- Läs mätplanen och kontrollera att den nya händelsen behövs. Använd Mixpanel för produktstatistik.
- Kryssklart är en statisk webbapp på GitHub Pages. Webbläsaren använder Mixpanel direkt, utan ett mellanliggande analysverktyg.
- Projektägaren har valt mätning utan samtyckesdialog. Behåll dataminimeringen, respektera Do Not Track och Global Privacy Control och granska integritetsfrågorna vid ändringar. Valet innebär ingen juridisk bedömning.

## Teknik och initiering

- `docs/site-config.js` innehåller webbplatsens publika projekttoken, produktionsadress och EU-adress. Lägg aldrig in en API-hemlighet.
- `docs/app.js` laddar `docs/metrics.js` asynkront. Använd den befintliga funktionen `track`. Initiera inte ytterligare instanser. Ett blockerande tillägg eller tjänstefel ska lämna sökningen användbar.
- `docs/metrics.js` kontrollerar värd, sökväg och integritetssignaler. Den laddar därefter `mixpanel-browser` 2.88.0, kärnversionen i `docs/vendor/mixpanel.js`. Uppdatera med `npm ci` och `npm run bundle-mixpanel` när SDK-versionen ändras. Redigera aldrig den genererade filen för hand.
- Låt automatisk insamling, sessionsinspelning, IP-baserad geolokalisering, kölagring och beständig identifiering vara avstängda. Offlineversionen och lokal utveckling skickar ingen statistik.

## Identitet

Appen saknar konton. Använd varken `identify`, användarprofiler eller `reset` för ”Nytt ord”. Det slumpmässiga ID:t finns i minnet under en sidladdning. Återbesök kan inte kopplas ihop. Om inloggning införs behöver identitetshanteringen utformas separat med stabilt internt användar-ID efter verifierad inloggning och återställning vid utloggning och kontobyte.

## Mätplan

Alla anrop finns i `docs/app.js`. Alla händelser har `platform=web`. Sökdata betyder `word_length` och `known_letter_count` som heltal och `is_example` som booleskt värde. Antal och svarstider är tal. En ny resultatsida räknas inte som en ny sökning.

| Händelse | Utlösare | Egenskaper utöver platform |
|---|---|---|
| `page_viewed` | Sidan laddas | Inga |
| `example_used` | Exemplet fylls i | Inga |
| `search_submitted` | En ny sökning startar | Sökdata |
| `search_results_viewed` | Första sidan visas, även vid noll träffar | Sökdata, `result_count`, `response_time_ms` |
| `more_results_viewed` | Fler ord visas | Sökdata, `result_count`, `response_time_ms`, `page_number` |
| `search_failed` | Ett fel visas för besökaren | Sökdata, `error_type` (timeout eller request_failed), `response_time_ms`, `page_number` |
| `new_word_started` | Besökaren väljer Nytt ord | Inga |

## Ändringar och verifiering

1. Använd fasta namn i snake_case. Välj ett beskrivande verb i dåtid för en avslutad handling. Prefixet för booleska egenskaper är `is_`.
2. Lägg anropet vid rätt tillståndsändring. Exempelvis `track('new_word_started')` efter återställning. Mät inte varje tangenttryckning, ord i en lista eller svar som hunnit bli inaktuellt.
3. Tillåt nya namn och egenskaper i filtret i `docs/metrics.js` och uppdatera testerna och tabellen. Skicka inte bokstäver, mönster, svar, fritext, fullständiga webbadresser, råa fel eller personuppgifter som egna egenskaper.
4. Kör `node --test`. Kontrollera anrop till EU-adressen med fångad testtrafik, kontrollera även ny identitet efter omladdning och att sökning fungerar när Mixpanel blockeras. Kontrollera händelser och datatyper i Mixpanel Live View när åtkomst finns.
