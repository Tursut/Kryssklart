# 0001 – Keep the handbook outside the Pages site

**Status** Introduced in [#9](https://github.com/Tursut/Kryssklart/issues/9) as part of [#8](https://github.com/Tursut/Kryssklart/issues/8).

## Problem and decision

The [deployment script](../../publish.mjs) publishes the entire `web/public/` tree at the GitHub Pages root. Store shared documentation in `handbook/` and link to the web guide from [AGENTS.md](../../AGENTS.md). This keeps the handbook and templates off the product site while leaving them visible in the public repository.

## Alternatives and consequences

The original publication source was `docs/`. [Issue #13](https://github.com/Tursut/Kryssklart/issues/13) moves it to `web/public/` so that tests, build scripts and area-specific guidance can live in `web/` without shipping to visitors.

## Verification

Run `git diff --exit-code origin/main HEAD -- web/public/` on the documentation branch. The documentation can be reverted separately without deploying the site.
