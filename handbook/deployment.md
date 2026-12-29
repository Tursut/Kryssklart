# Release and rollback guide

[Website](https://tursut.github.io/Kryssklart/) · [Pages runs](https://github.com/Tursut/Kryssklart/actions) · [Deployment script](../publish.mjs)

## What goes live?

`npm run deploy` runs the [release checks](../web/release.mjs) and local Node tests. The script requires a clean checkout before and after testing. It fetches from GitHub, checks that the tested commit still matches `origin/main` and publishes **only its `web/public/` tree** at the root of `gh-pages`. It skips the publication commit when the trees match. Local edits, the offline file and SQL are outside the published tree.

Handbook-only changes need a reviewed PR. Supabase changes follow a separate procedure below.

## Before releasing the website

1. Confirm release authorization for the reviewed version. Assign a release owner. Coordinate a brief pause in merges and other releases.
2. Use a clean checkout with Git, Node.js and npm. Verify the personal GitHub account Tursut and check that both URLs are exactly `https://github.com/Tursut/Kryssklart.git`.

```sh
git remote get-url origin
git remote get-url --push --all origin
git status --porcelain
git fetch origin main gh-pages
git rev-parse origin/main origin/gh-pages origin/main:web/public
git diff --stat origin/gh-pages^{tree} origin/main:web/public
```

3. Stop on local changes or unexpected files. Record the approved main commit, previous Pages commit and intended web tree SHA in the release issue. Review the diff. If main has advanced, review the new version before proceeding.
4. Use a separate worktree for the reviewed version. Choose an unused directory name.

```sh
git worktree add --detach ../kryssklart-release origin/main
cd ../kryssklart-release
npm test
node web/standalone.mjs
git rev-parse HEAD HEAD:web/public
```

Run the [browser checks](testing.md#browser-checks). Verify that HEAD and the web tree match the recorded values.

## Publish and verify

Run only after release approval. Stop if any command fails. The last comparison verifies that the published tree matches the tested one.

```sh
git fetch origin main gh-pages
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" && npm run deploy
git fetch origin gh-pages
git rev-parse origin/gh-pages
git diff --exit-code HEAD:web/public origin/gh-pages^{tree}
```

If the release stops because main advanced, review the new commit and start again in a clean checkout. Publication always uses the tested SHA. A concurrent change to Pages can still cause the push to fail. If it differs, investigate what went live before trying again.

Wait for the Pages run to succeed. Reload the website and try KABA, B?K and **Nytt ord**. Check for missing assets under `/Kryssklart/`. Record the Pages commit, result and time in the issue.

## Roll back the website

Pause other releases. Find the last working **main commit** and its **Pages commit** in the release issue. Pages stores the website at its root. Main stores it under `web/public/`. Check compatibility with the current search function. For a small isolated regression, reverting the offending change in a PR may suffice.

Use a fresh clone from the current origin. Keep imports, exports and backups outside the checkout. Never merge an old clone, restore a historical build archive or publish a client with embedded dictionaries. Port individual code changes onto current main and use synthetic fixtures. If no compatible dictionary-free version exists, pause search or fix forward.

Set `GOOD_MAIN` and `GOOD_PAGES` to reviewed full commit IDs from a dictionary-free release. Inspect the candidate file list and content for bulk data, including inline data. Stop on any failure or unexpected file. Use an unused branch name with the issue number.

```sh
git fetch origin main gh-pages
git merge-base --is-ancestor "${GOOD_MAIN:?Set the working main commit}" origin/main
git merge-base --is-ancestor "${GOOD_PAGES:?Set the corresponding Pages commit}" origin/gh-pages
git diff --exit-code "$GOOD_MAIN:web/public" "$GOOD_PAGES^{tree}"
git ls-tree -rl "$GOOD_PAGES"
git diff origin/main:web/public "$GOOD_PAGES^{tree}"
git worktree add --no-track -b fix/42-restore-web ../kryssklart-restore origin/main
cd ../kryssklart-restore
git restore --source="$GOOD_MAIN" --staged --worktree -- web/public
git diff --cached --stat
git diff --exit-code "$GOOD_PAGES^{tree}" "$(git write-tree):web/public"
node --test web/test/assets.test.js
npm test
```

If the trees already match the deployed site, no website rollback is needed. Investigate the API or data separately. Never relax the asset checks to pass a rollback.

Review the diff, test and open a rollback PR. After review and merge, follow the usual release procedure above. Preserve `gh-pages` history. Document the failure and the checks confirming recovery.

## Supabase

Rolling back the website leaves data unchanged. The [initial import](../database/README.md) requires an empty schema setup. For an existing database, each change needs a tested migration plan, a verified backup or other proven recovery path and an approved target project. Test [read access and permissions](testing.md#database-checks) in isolation. Document how old and new clients work during the transition. On failure, pause further writes and follow the recovery plan for that change.
