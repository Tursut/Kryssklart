# Testhandbok

[Snabbstart](../README.md) · [Arbetsflöde](../CONTRIBUTING.md) · [Publicering](deployment.md)

## Före en pull request

Kör `npm test` från repots rot med Node.js 20 eller senare. Detta kör `node --test`. En grön körning betyder att alla tester har passerat. Tester av sökanrop använder simulerade svar. De verifierar inte att Supabase är tillgängligt eller att tabellen har rätt behörigheter.

| Ändring | Ytterligare kontroll |
| --- | --- |
| Dokumentation | Följ ändrade steg från ren klon. Kontrollera länkar, exempel och att interna filer ligger utanför `docs/`. |
| Webb eller söklogik | Kör webbproven nedan samt `node standalone.mjs`. Öppna offlinefilen och upprepa ett ledtrådsprov utan nätverk. |
| Nya fraser eller tabeller | Kör `node database/fakta/kontroll.mjs`, kontrollera antal och diff, testa rätt och fel bokstäver samt offlinebygget. |
| Statistik | Kör `node --test test/metrics.test.js`. Följ [mätplanen](../AGENTS.md#mätplan) med fångade anrop. Prova blockerad mätning. |
| SQL, import eller behörigheter | Använd en isolerad databas och prova klientroller enligt nedan. |
| Ny läsare | Testa kända exempel, oväntade tecken, trasig indata, omkörning, samma ord i olika kryss och stopp vid oklar rättighet. Se [exempel](../ingestion/README.md). |

Skriv kommandon, miljö, resultat och eventuella luckor i PR. Se [ärende #11](https://github.com/Tursut/Kryssklart/issues/11) för införandet av GitHub Actions. När arbetsflödet finns på din gren beskriver `handbook/ci.md` hur du kör samma steg lokalt. Kontrollera fliken **Checks** för senaste commit i din PR. Komplettera med manuella prov för det som inte täcks.

## Webbprov

Starta enligt [snabbstarten](../README.md). Testa på mobilbredd, exempelvis 360 px, och dator. Bokstavssökningar från den lokala servern använder den publika sökfunktionen. Använd påhittade testdata.

1. Välj tre rutor. Skriv B och K med en tom position i mitten. Kontrollera att BOK finns bland träffarna.
2. Öka till åtta rutor, skriv i den sista, minska till tre och öka igen. De tre första rutorna ska behållas och den sista vara tom. Prova snabba byten och systemets inställning för minskad rörelse.
3. Prova `ÄP?LE`, `?ÅT`, `Ö?A` och `ZZZZZ`. Inga förslag får bryta mot mönstret. Sista sökningen ska ge ett tydligt tomläge. Ett nätverksfel ska ge ett separat felmeddelande.
4. Välj tio rutor och skriv KANELBULLE utan att behöva rulla i sidled. Återställ med **Nytt ord**. Fem tomma rutor och ett tomt ledtrådsfält ska visas.
5. Sök på LEK med fyra rutor och S först. SPEL och SKOJ ska visas. Fyll i P som andra bokstav. Endast SPEL ska återstå.
6. Prova GÅS RUNT I MEKKA med fyra rutor. KABA ska passa och ett motstridigt första tecken utesluta svaret. Testa även en okänd ledtråd och kontrollera att användaren får veta när bara bokstäverna används.

## Databasprov

Starta från [importguiden](../database/README.md) i en tom testmiljö med rollerna `anon` och `authenticated`. Använd en anslutning som får växla till klientrollen. Följande läsprov körs efter import.

```sql
begin;
set local role anon;
select public.kryssklart_sok('A?G??', 0);
select public.kryssklart_sok('A?G??', 12);
select public.kryssklart_sok('ZZZZZ', 0);
select has_table_privilege(current_user, 'kryssklart.ord', 'select');
rollback;
```

Upprepa med `authenticated`. Kontrollera högst tolv matchande ord per sida, samma totalantal för identiskt mönster och inga upprepningar mellan sidorna. ZZZZZ ska ge noll träffar. Behörighetskontrollen ska ge `false`. Prova separat att felaktiga tecken och negativa startvärden avvisas. Vid uppgradering ska även föregående version, uppgradering och återställning provas i testmiljön.

## Utvärdera ledtrådar

Jämför samma urval och inställningar före och efter ändringen. Håll hela korsord utanför importen och räkna dubblettbilder en gång. Redovisa undantag, antal testade ledtrådar och förändrade träffar, inklusive förlorade svar.

- **Direktträff** betyder att facit finns bland ledtrådsförslagen när bara formuleringen och längden används. Redovisa flerordiga ledtrådar separat.
- **Ordlistetäckning** anger om den ifyllda ordformen finns i ordlistan.
- **Bokstavstest** mäter hur ofta facit syns bland de första tolv med första och sista bokstaven kända för ord med minst fyra rutor.

[Den första mätningen](https://github.com/Tursut/Kryssklart/issues/7) beskriver ett litet urval. Privata facit ingår inte i repot. Nya mätningar behöver egna, oberoende testkryss. Andelen sökningar med minst en träff i Mixpanel är ett separat mått.
