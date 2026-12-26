# 0001 – Keep the handbook outside the Pages site

**Status** Proposed in [#9](https://github.com/Tursut/Kryssklart/issues/9) as part of [#8](https://github.com/Tursut/Kryssklart/issues/8).

## Problem and decision

The [deployment script](../../publish.mjs) publishes the entire `docs/` tree at the GitHub Pages root. Store shared documentation in `handbook/` and link to the web guide from [AGENTS.md](../../AGENTS.md). This keeps the handbook and templates off the product site while leaving them visible in the public repository.

## Alternatives and consequences

Moving the app to `web/` would require changes to tests, build scripts and deployment. Evaluate that move separately. Revisit this decision if the publication source changes.

## Verification

Run `git diff --exit-code origin/main HEAD -- docs/` on the documentation branch. The documentation can be reverted separately without deploying the site.
