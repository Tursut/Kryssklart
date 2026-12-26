# Källregister

[Insamling](../ingestion/README.md) · [Testning](testing.md)

Detaljerade villkor, ändringar och kommandon finns i respektive guide. Kontrollera dem mot den version som faktiskt ska användas. Behåll källangivelser i webb och offlinefil.

| Källa | Användning och utdata | Villkor och bygganvisning |
| --- | --- | --- |
| Språkbanken SALDO och Flex | Ordformer och frekvens via `data.tsv` till Supabase | [CC BY 4.0 och import](../database/README.md) |
| KTH Synlex | Svenska synonymer i `docs/synlex.js` | [Synlex villkor och bearbetning](../database/README.md#bygg-om-ledtrådslexikonet). Behåll filens upphovsnotis. |
| Egna fraser och Wikidata | Manuella fraser, huvudstäder och grundämnen i `docs/phrases.js` | [Frasguiden](../database/fraser/README.md). Wikidatas strukturerade data har CC0. Kontrollera egna bidrag separat. |
| Folkets lexikon | Ordförklaringar i `docs/definitions.js` | [CC BY-SA 2.5 och byggsteg](../database/fraser/README.md) |
| Wikidata och NobelPrize.org | Faktakopplingar i `docs/facts.js` | [CC0 och tjänstevillkor](../database/fakta/README.md) |
| Svenska Wiktionary | Definitioner i `docs/wiktionary.js` | [CC BY-SA 4.0 och byggsteg](../database/fakta/README.md) |

## Innan en ny källa läggs till

Registrera ansvarig, ID, länk, version eller hämtdatum, ursprung, licenslänk eller tillstånd samt eventuella krav på källangivelse och vidarelicensiering. Skriv vilka bearbetningar som görs och var resultatet hamnar. Beskriv hur just den källans poster kan tas bort igen. Ange var tillstånd kan verifieras utan att publicera privat korrespondens.

Att material går att läsa gratis räcker inte för att avgöra om det får samlas in automatiskt och återpubliceras. Stäm av rättigheter även för härledda filer. Alla besökare kan ladda ner tabellerna från Pages och offlinefilen.

## Jämför samma versioner

Spara källfilernas kontrollsummor vid godkänd uppdatering. Jämför antalet ordpar före och efter normalisering. Håll isär antal sökbara formuleringar, unika svar och oberoende förekomster i korsord. Se [kvalitetskontrollen](testing.md#utvärdera-ledtrådar).
