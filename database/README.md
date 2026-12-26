# Ordimport för Kryssklart

Den första importen är redan gjord i projektet Kryssklart. Proceduren nedan bygger en ny, tom databas med rollerna `anon` och `authenticated` som finns i Supabase. Den avbryts om schemat redan finns.

Läs [databasreglerna](AGENTS.md) före ändringar. För nya ledtrådskällor finns [insamlingens guide](../ingestion/README.md).

## Datakällor

- Språkbanken (2017). [SALDOs morfologi](https://doi.org/10.23695/agcm-ny22). [Hämta saldom.xml](https://svn.spraakbanken.gu.se/sb-arkiv/pub/lmf/saldom/saldom.xml).
- Zechner, Niklas (2025). [Frekvenslexikonet Flex](https://doi.org/10.23695/7kq9-6n10). [Hämta flex.csv.zip](https://sprakbanken.se/nedladdningar/flex.csv.zip).

Båda distribueras av Språkbanken under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.sv). Behåll hänvisningarna, licensen och beskrivningen av ändringar vid vidare användning. Vi väljer ut enkla ord på 1–10 bokstäver, utesluter sammansättningsled och vissa ordklasser, normaliserar skiftläge och NFC, sammanför dubbletter och kompletterar med genomsnittlig frekvens per miljon från tre texttyper i Flex. Saknad frekvens får värdet noll. Grundform markeras när ordet matchar minst en tillhörande grundform.

## Återskapa importen

Spara de två källfilerna i en arbetsmapp utanför repot. Kör kommandona där med Python 3, lxml och PostgreSQL-klienten psql. Ange databasanslutningen via psql:s vanliga miljövariabler och en lokal lösenordsfil. Lägg inga inloggningsuppgifter i repot.

```sh
python3 /sökväg/till/database/extrahera.py
psql -X -f /sökväg/till/database/import.psql
```

Skriptet läser data.tsv på klienten. En avvikande kontrollsumma eller ett fel rullar tillbaka transaktionen. Denna version innehåller 313 912 ordformer, 64 929 grundformer och 174 476 poster med positiv frekvens. SHA-256 för data.tsv är `37a7865449b8bee8b1ba6d4c26319985fbd86601b4eed32aad34b47df592747a`. Vid en ny dataversion behöver man granska urvalet, uppdatera antalet och kontrollsumman samt justera sidgränsen i sökfunktionen. Importen i Supabase gjordes i omgångar med kontroll innan sökfunktionen skapades.

## Åtkomst

Tabellen i schemat kryssklart är privat. RLS är avsiktligt aktiverat utan tillåtande policy. Inga klientroller har direkta tabellrättigheter. Den exponerade funktionen public.kryssklart_sok anropar en avgränsad läsfunktion med fast sökväg i det privata schemat. Bara public ska exponeras av Data API för den här appen. För ett annat projekt, byt URL och publicerbar klientnyckel i docs/search.js.

```sql
select public.kryssklart_sok('A?G??', 0);
select public.kryssklart_sok('A?G??', 12);
select public.kryssklart_sok('B?K');
```

Varje svar har högst tolv ord samt ett totalt antal träffar. Anropet är publikt. Det finns ingen egen spärr för antal anrop per användare.

## Bygg om ledtrådslexikonet

Hämta [synpairs.xml från Folkets synonymlexikon](https://folkets-lexikon.csc.kth.se/lexikon/synpairs.xml) och lägg den bredvid data.tsv i arbetsmappen. Kör följande därifrån.

```sh
python3 /sökväg/till/database/ledtradar.py
```

Skriptet skapar docs/synlex.js utan att ändra databasen. Det normaliserar skiftläge och blanksteg, slår ihop dubbletter, behåller svar som finns i data.tsv och sorterar dem efter Synlex bedömningar. Ett fåtal uppslag har fått manuellt valda svar. Behåll copyright, villkor och ändringsnotis i filen när den distribueras. Versionen av synpairs.xml från 2020-02-22 har SHA-256 `6dad0c2fe58b909fbf2999512017b0008a0e09ad84dd595995f6388ca96ad147`.
