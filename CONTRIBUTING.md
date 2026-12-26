# From issue to reviewed change

[Issues](https://github.com/Tursut/Kryssklart/issues) · [New issue](https://github.com/Tursut/Kryssklart/issues/new/choose) · [Open pull requests](https://github.com/Tursut/Kryssklart/pulls)

Write project documentation in English. Keep Swedish UI labels, actual crossword examples and original source names intact. Record decisions, ownership and progress on GitHub so another contributor can resume without access to chat history. Use synthetic examples in this public repository.

## 1. Choose a task

Search open and closed issues. Use the task, bug or data source template. Include the area in the title, for example **[Web] Preserve focus when changing word length**. Link the parent issue. Split large tasks into changes that reviewers can verify and revert individually.

| Stage | What the next contributor needs |
| --- | --- |
| Proposal | Motivation and open questions |
| Ready | Scope, dependencies, acceptance criteria and test cases |
| In progress | Owner or agent session, branch and affected files |
| In review | PR link, verification and outstanding risks |
| Done | Criteria met and change merged or research findings documented |

Use comments and the open or closed issue state. No special labels or board are required. If blocked, record the dependency and what would unblock the work.

## 2. Isolate parallel work

Follow the [quick start](README.md#quick-start) for a first clone. Check that the project uses the personal GitHub account **Tursut**. Both remote URLs must be `https://github.com/Tursut/Kryssklart.git`.

```sh
git remote get-url origin
git remote get-url --push --all origin
git status -sb
git fetch origin main
```

Use `area/number-short-description` for the branch. This example starts a second session for fictional issue 42 from an existing clone. Replace the number, path and branch with your own.

```sh
git worktree add --no-track -b web/42-focus ../kryssklart-42 origin/main
cd ../kryssklart-42
git status -sb
npm test
```

On separate computers, use separate clones and create a branch with `git switch --no-track -c web/42-focus origin/main`. Each checkout has its own dependencies and local files. Choose different ports for concurrent servers on one machine.

Claim the issue on GitHub and read the [area instructions](AGENTS.md). If two tasks affect one interface, agree on example input, expected output and merge order in the issue. Choose one contributor to rebuild shared generated files after combining source changes.

## 3. Test and open a pull request

1. Run the [relevant checks](handbook/testing.md). Record expected and actual behavior for failures.
2. Stage only intended files with `git add`. Review `git diff --cached --stat`, `git diff --cached` and `git diff --cached --check`. Check for missing new files.
3. Commit with a clear summary. After verifying the account, run `git push -u origin HEAD` on the task branch. Open a PR targeting `main` using the template.
4. Use `Closes #42` if the PR completes the task. Use `Part of #8` for ongoing parent work. Describe test results, risk and rollback.
5. The reviewer checks the diff against the criteria, repeats the most important test and looks for unrelated changes. Rerun affected tests after resolving conflicts. Merge after review.

Merging updates the source. Handle [website releases](handbook/deployment.md) and Supabase changes separately. Record the deployed version and outcome in the PR or release issue.

## Handoff between sessions

Copy this checklist into the issue. Push the branch before handing it to a contributor on another machine.

```text
Status and owner
Branch, last pushed commit and PR
Completed and pending acceptance criteria
Checks run and results
Unpushed work
Blockers, dependencies and next action
```

Run `git fetch origin` and verify the commit against the handoff. In a new clone, use `git switch --track origin/web/42-focus` for the example branch. Confirm that the previous owner has finished before writing to the same branch.
