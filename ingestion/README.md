# Insamling av korsordsdata

[Arbetsregler](AGENTS.md) · [Källor och befintliga byggskript](../handbook/data-sources.md) · [Föreslagen utbyggnad](https://github.com/Tursut/Kryssklart/issues/8)

## Vad kan jag göra nu?

- **Lägga till ett eget svar.** Följ [frasguiden](../database/fraser/README.md). En rad i `database/fraser/egna.tsv` kan ge flera uttryck för ett svar. Bygg om i en separat arbetskopia och testa både rätt och motstridiga bokstäver.
- **Uppdatera ord eller fakta.** Välj rätt [källa](../handbook/data-sources.md), använd versionssatta indata och kontrollera diffen. Ett ombygge kan ändra många filer om källan har uppdaterats.
- **Undersöka en ny källa.** Använd [ärendemallen för insamling](https://github.com/Tursut/Kryssklart/issues/new/choose). Börja med ett litet prov och ange vad som får användas.

## Så utformar vi en ny läsare

Planera en läsare per format. CSV och JSON kan redan innehålla ett ordpar per post. För PDF, skärmbilder eller foton krävs ofta tolkning av rutnät, pilar, delade ledtrådar och korsningar. Börja med en liten, egenritad bild med känt facit. Spara vilken sida och ruta som ligger bakom varje avläsning så att en granskare kan hitta tillbaka.

Följande är **ett syntetiskt testfall** för kommande arbete, ingen färdig importspecifikation.

| Käll-ID | Kryss-ID | Position | Ledtråd | Svar | Förväntad hantering |
| --- | --- | --- | --- | --- | --- |
| demo | 01 | 2,3 vågrätt | Husdjur | KATT | Ny observation |
| demo | 01 | 2,3 vågrätt | Husdjur | KATT | Samma observation, räkna en gång |
| demo | 02 | 1,4 lodrätt | Husdjur | KATT | Ytterligare en observation |
| demo | 02 | 4,1 vågrätt | Husdjur | HUND | Behåll som alternativ |
| demo | 03 | 1,1 vågrätt | Husdjur | K?TT | Granska manuellt |

Med godkända rättigheter och kontrollerade bokstäver blir det tre observationer av två olika par. En ny körning av filen ska ge samma antal. Om två avläsningar av **samma position** skiljer sig måste någon avgöra vilken som stämmer. Sådana konflikter skiljer sig från två giltiga svar på samma ledtråd i olika positioner.

## När är försöket användbart?

Rapportera antal indatarader, unika kryss, dubbletter, fel, nya par och effekten på [oberoende testkryss](../handbook/testing.md). Ange hur andelen korrekta avläsningar har kontrollerats manuellt. Dokumentera kostnad och tidsåtgång per kryss när relevanta. Lämna ett reproducerbart kommando, exempel och förväntat resultat i en framtida läsares README.
