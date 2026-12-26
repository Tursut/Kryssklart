# Publicera och återställa Kryssklart

[Webbplats](https://tursut.github.io/Kryssklart/) · [Pages-körningar](https://github.com/Tursut/Kryssklart/actions) · [Publiceringsskript](../publish.mjs)

## Vad går i produktion?

`npm run deploy` kör lokala Node-tester och startar sedan `publish.mjs`. Skriptet hämtar på nytt från GitHub och använder **hela katalogen `docs/` från den senaste `origin/main`** som rot på `gh-pages`. Om filträdet är identiskt görs ingen ny publiceringscommit. Lokala ändringar, offlinefilen och SQL läggs inte ut av skriptet.

För rena handboksändringar räcker en granskad PR. Databasändringar har en separat rutin längre ned.

## Före webbpublicering

1. Kontrollera att uppdraget omfattar publicering av den granskade versionen. Utse en ansvarig. Samordna ett kort uppehåll i sammanslagningar och andra publiceringar under körningen.
2. Använd en ren arbetskopia, Git och Node.js med npm. Verifiera att GitHub använder det personliga kontot Tursut och att båda adresserna är exakt `https://github.com/Tursut/Kryssklart.git`.

```sh
git remote get-url origin
git remote get-url --push --all origin
git status --porcelain
git fetch origin main gh-pages
git rev-parse origin/main origin/gh-pages origin/main:docs
git diff --stat origin/gh-pages^{tree} origin/main:docs
```

3. Stoppa vid lokala ändringar eller oväntade filer. Spara SHA för godkänd main-commit, föregående Pages-commit och det tänkta webbträdet i releaseärendet. Jämför med faktisk diff. Om main redan har gått vidare behöver den nya versionen granskas.
4. Kör från en separat arbetskopia av den granskade versionen. Välj ett ledigt mappnamn.

```sh
git worktree add --detach ../kryssklart-release origin/main
cd ../kryssklart-release
npm test
node standalone.mjs
git rev-parse HEAD HEAD:docs
```

Genomför [webbproven](testing.md#webbprov). Kontrollera att HEAD och trädet motsvarar de sparade värdena.

## Publicera och verifiera

Kör följande endast med godkänd publicering. Avbryt vid fel. Den sista jämförelsen kontrollerar att webbträdet är identiskt med det som testades.

```sh
git fetch origin main gh-pages
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" && npm run deploy
git fetch origin gh-pages
git rev-parse origin/gh-pages
git diff --exit-code HEAD:docs origin/gh-pages^{tree}
```

Skriptets egen hämtning gör att `main` kan hinna ändras efter kontrollen. Den nuvarande rutinen kräver därför samordning och efterkontroll. Om jämförelsen misslyckas, undersök vilken version som faktiskt gick ut innan någon ny körning görs.

Följ Pages-körningen till grönt. Öppna webbplatsen med omladdning och prova KABA, B?K och **Nytt ord**. Kontrollera att inga resurser saknas under `/Kryssklart/`. Anteckna Pages-commit, resultat och tid i ärendet.

## Återställ webbplatsen

Pausa andra leveranser. Hämta senaste fungerande **main-commit** och tillhörande **Pages-commit** från releaseärendet. Pages har webbplatsen i roten medan main har den under `docs/`. Kontrollera att den gamla klienten fortfarande fungerar mot dagens sökfunktion. Vid en liten, isolerad regression kan en vanlig revert av den felande ändringen i en PR räcka.

För att återlägga hela webbträdet, sätt `GOOD_MAIN` och `GOOD_PAGES` till de två verifierade fullständiga commit-ID:na. Kör från en arbetskopia av repot. Ge grenen ett ledigt namn med ärendenummer. Avbryt om ett steg misslyckas.

```sh
git fetch origin main gh-pages
git diff --exit-code "${GOOD_MAIN:?Ange fungerande main-commit}:docs" "${GOOD_PAGES:?Ange tillhörande Pages-commit}^{tree}"
git worktree add --no-track -b fix/42-aterstall-webb ../kryssklart-aterstall origin/main
cd ../kryssklart-aterstall
git restore --source="$GOOD_MAIN" --staged --worktree -- docs/
git diff --cached --stat
git diff --cached --exit-code "$GOOD_MAIN" -- docs/
```

Granska diffen, kör testerna och skapa en återställnings-PR. Efter granskning och sammanslagning följer den vanliga rutinen ovan. Skriv inte över historiken på `gh-pages`. Dokumentera vad som gick fel och vilka kontroller som bekräftar återställningen.

## Supabase

En webbåterställning ändrar inga data. [Första importen](../database/README.md) förutsätter en tom struktur. För en befintlig databas måste varje förändring ha en separat provad migrationsplan, en kontrollerad säkerhetskopia eller annan verifierad återställningsväg och ett godkänt målprojekt. Prova [läsning och behörigheter](testing.md#databasprov) i isolerad miljö. Beskriv hur gamla och nya klienter fungerar under bytet. Om en ändring misslyckas, pausa fortsatta skrivningar och följ den testade återställningsplanen för just den ändringen.
