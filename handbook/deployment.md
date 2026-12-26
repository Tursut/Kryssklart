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

The commands below also handle releases from before the move, when the source lived under `docs/`. To restore the entire site, set `GOOD_MAIN` and `GOOD_PAGES` to the two verified full commit IDs. Run from a repository checkout. Use an unused branch name with the issue number. Stop if any command fails.

```sh
git fetch origin main gh-pages
site=web/public
git cat-file -e "${GOOD_MAIN:?Set the working main commit}:$site" 2>/dev/null || site=docs
git diff --exit-code "$GOOD_MAIN:$site" "${GOOD_PAGES:?Set the corresponding Pages commit}^{tree}"
git worktree add --no-track -b fix/42-restore-web ../kryssklart-restore origin/main
cd ../kryssklart-restore
git diff --binary --no-renames HEAD:web/public "$GOOD_PAGES^{tree}" | git apply --index --directory=web/public
git diff --cached --stat
git diff --exit-code "$GOOD_PAGES^{tree}" "$(git write-tree):web/public"
```

Review the diff, test and open a rollback PR. After review and merge, follow the usual release procedure above. Preserve `gh-pages` history. Document the failure and the checks confirming recovery.

## Supabase

Rolling back the website leaves data unchanged. The [initial import](../database/README.md) requires an empty schema setup. For an existing database, each change needs a tested migration plan, a verified backup or other proven recovery path and an approved target project. Test [read access and permissions](testing.md#database-checks) in isolation. Document how old and new clients work during the transition. On failure, pause further writes and follow the recovery plan for that change.
