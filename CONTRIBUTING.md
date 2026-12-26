# Från ärende till granskad ändring

[Alla ärenden](https://github.com/Tursut/Kryssklart/issues) · [Nytt ärende](https://github.com/Tursut/Kryssklart/issues/new/choose) · [Öppna pull requests](https://github.com/Tursut/Kryssklart/pulls)

Använd GitHub för beslut, ansvar och status. En person som inte har sett chatten ska kunna fortsätta från ärendet. Skriv på svenska och använd syntetiska exempel i det offentliga repot.

## 1. Välj och avgränsa

Sök i både öppna och stängda ärenden. Välj mallen för uppgift, fel eller källa. Ange området i titeln, exempelvis **[Webb] Behåll fokus vid byte av ordlängd**. Länka ett eventuellt huvudärende. Dela stora uppdrag i ändringar som kan granskas och återställas var för sig.

| Läge | Vad nästa person behöver se |
| --- | --- |
| Förslag | Behov och öppna beslut. |
| Redo | Avgränsning, beroenden, acceptanskriterier och testfall. |
| Pågår | Ansvarig person eller agent, gren och berörda filer i en kommentar. |
| Granskning | Länk till PR, verifiering och kvarvarande risk. |
| Klart | Kriterier uppfyllda och ändringen sammanfogad eller undersökningsresultatet dokumenterat. |

Använd kommentarer och öppet eller stängt ärende. Flödet fungerar utan särskilda etiketter eller en projektboard. Skriv **Blockerat** och ange beroendet när arbetet stannar.

## 2. Arbeta isolerat

Följ [snabbstarten](README.md) vid första klonen. Kontrollera att GitHub-inloggningen för projektet är **Tursut**. Båda adresserna nedan ska vara `https://github.com/Tursut/Kryssklart.git`.

```sh
git remote get-url origin
git remote get-url --push --all origin
git status -sb
git fetch origin main
```

Välj ett eget namn enligt `område/nummer-kort-beskrivning`. Exemplet nedan visar hur en andra agent arbetar parallellt med fiktiva ärende 42. Byt nummer, mapp och gren. Kör från den befintliga klonen.

```sh
git worktree add --no-track -b web/42-fokus ../kryssklart-42 origin/main
cd ../kryssklart-42
git status -sb
npm test
```

Använd en separat klon om agenterna är på olika datorer. Skapa då grenen där med `git switch --no-track -c web/42-fokus origin/main`. Varje arbetskopia har egna beroenden och lokala filer. Välj olika portar på samma dator.

Gör anspråk på uppgiften i GitHub och läs [områdesreglerna](AGENTS.md). Om två uppgifter berör samma gränssnitt, skriv ett exempel på indata och förväntat svar i ärendet. Enas om vilken PR som går först. Utse **en** ansvarig för att bygga om gemensamma genererade filer efter att källändringarna är sammanförda.

## 3. Testa och lämna en pull request

1. Kör [relevanta tester](handbook/testing.md). Dokumentera både väntat och observerat resultat vid fel.
2. Välj avsedda filer med `git add`. Granska `git diff --cached --stat`, `git diff --cached` och `git diff --cached --check`. Kontrollera även att nya filer verkligen har lagts till.
3. Skapa en commit med tydlig svensk beskrivning. Kör `git push -u origin HEAD` från din uppgiftsgren efter kontokontrollen. Skapa en PR till `main` med mallen.
4. Använd `Closes #42` om ändringen slutför uppgiften. Skriv `Del av #8` för ett större arbete som fortsätter. Beskriv testresultat, risk och återställning.
5. Granskaren jämför diffen med acceptanskriterierna, provar den viktigaste kontrollen och ser till att inga orelaterade ändringar följer med. Kör om berörda tester efter konfliktlösning. Sammanfoga först efter granskning.

En sammanslagen PR uppdaterar källkoden. [Publicering](handbook/deployment.md) och ändringar i Supabase hanteras separat. Registrera version och utfall i PR eller releaseärende när de utförs.

## Överlämning mellan sessioner

Kopiera följande till ärendet. Om nästa agent arbetar på en annan dator måste grenen också finnas på GitHub för att den ska kunna hämtas.

```text
Läge och ansvarig
Gren, senast pushade commit och eventuell PR
Klart och återstående acceptanskriterier
Körda tester och resultat
Lokala ändringar som inte är pushade
Hinder, beroenden och nästa konkreta steg
```

Hämta en överlämnad gren med `git fetch origin` och kontrollera att commit stämmer med överlämningen. Vid en ny klon kan du sedan köra `git switch --track origin/web/42-fokus`. Kontrollera med föregående ansvarig innan du fortsätter skriva till samma gren.
