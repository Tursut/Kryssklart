# Automated checks

The [GitHub Actions workflow](../.github/workflows/ci.yml) runs **Tester och offlinebygge** on pull requests targeting `main` and on pushes to `main`. A newer run for the same PR or branch cancels the previous run. The job uses Ubuntu 24.04, Node.js 24 and Google Chrome. It has read-only access to repository contents, uses no production secrets and does not deploy.

## Reproduce the checks locally

Use Node.js 24, npm and Google Chrome. Run these commands from the repository root. The first two steps work without installing packages.

```sh
npm test
# Private inputs only: npm run test:private
npm ci --ignore-scripts --no-audit --no-fund
npm run test:browser
```

`npm ci` replaces the packages in `node_modules/`. The last command builds `Kryssklart.html` and runs the [browser checks](../web/checks/browser.mjs). To use a local Chromium executable on Linux, run `CHROME_PATH=/usr/bin/chromium npm run test:browser`.

## What a passing run means

1. The Node.js tests passed.
2. The dictionary check found the indexed clues and validated their keys and answers. The word count alone says nothing about accuracy.
3. The offline build succeeded. Playwright tested the local web files under `/Kryssklart/` and the generated HTML at widths of 360 and 1280 pixels. Offline search must show a connection notice. In the web build an unrestricted **Gås runt i Mekka** search must return KABA. Tests cover grouped clue answers, screen reader feedback, ranking without visible counts, click-through from either tab, resize motion, reduced motion and long-word pagination. The layout must fit the screen. **Nytt ord** must clear the clue and restore five empty cells. The test rejects external requests.

CI also imports synthetic fixtures into disposable PostgreSQL and checks role access, ranking and quotas. The browser checks use synthetic data and intercepted requests. They simulate the production origin to verify the EU endpoint, fixed dimensions, a fresh identity on reload and search with the SDK blocked. Verify database permissions, production releases and analytics delivery separately when your change affects them.

## Troubleshooting

Open **Checks** on the PR or [Actions](https://github.com/Tursut/Kryssklart/actions/workflows/ci.yml). Select the latest run for your commit and reproduce the first failing step locally. For installation errors, check the npm log and lockfile. For browser failures, check the last logged build and viewport, repeat the search manually and inspect the test's local file routing for new paths or file types.

Push the fix to the same branch. Review is still required after a passing run. Repository rules determine whether a failing check prevents a merge.
