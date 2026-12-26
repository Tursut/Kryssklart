# 0001 – Placera handboken utanför Pages

**Status** Föreslaget i [#9](https://github.com/Tursut/Kryssklart/issues/9) som del av [#8](https://github.com/Tursut/Kryssklart/issues/8).

## Behov och beslut

[Publiceringsskriptet](../../publish.mjs) använder hela `docs/` som rot på GitHub Pages. Lägg gemensam dokumentation i `handbook/` och styr agenter till webbreglerna från [AGENTS.md](../../AGENTS.md). Det håller handbok och mallar utanför webbplatsen medan de är läsbara i det offentliga repot.

## Alternativ och följder

En flytt till `web/` skulle kräva ändringar av tester, byggskript och publicering. Den kan utvärderas separat. Om publiceringskällan byts, granska katalogvalet igen.

## Kontroll

Jämför webbträdet före och efter dokumentationsändringen med `git diff --exit-code origin/main HEAD -- docs/`. Vid återgång kan dokumentationsändringen återställas i en separat PR utan webbpublicering.
