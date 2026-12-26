# Testing guide

[Quick start](../README.md#quick-start) · [Contribution workflow](../CONTRIBUTING.md) · [Deployment](deployment.md)

## Before opening a pull request

Run `npm test` from the repository root with Node.js 20 or later. This invokes `node --test`. The search tests use simulated responses. They cannot establish that Supabase is available or that database permissions are correct.

| Change | Additional checks |
| --- | --- |
| Documentation | Follow changed instructions from a clean clone. Verify links, examples and the absence of internal documents in `docs/`. |
| Web app or search logic | Run the browser checks below and `node standalone.mjs`. Open the offline file and repeat a clue search without network access. |
| Phrases or tables | Run `node database/fakta/kontroll.mjs`. Review counts and diffs. Try matching and conflicting letters and test the offline build. |
| Analytics | Run `node --test test/metrics.test.js`. Follow the [measurement plan](../AGENTS.md#measurement-plan) with intercepted traffic. Test with tracking blocked. |
| SQL, imports or permissions | Use an isolated database and test client roles as described below. |
| New parser | Exercise known examples, unexpected characters, corrupt input, repeated imports, identical words in different puzzles and unclear usage rights. See the [sample cases](../ingestion/README.md). |

Record commands, environment, results and gaps in the PR. See [issue #11](https://github.com/Tursut/Kryssklart/issues/11) for the GitHub Actions rollout. On branches with the workflow, `handbook/ci.md` describes how to reproduce it. Check the latest commit under **Checks** and run any remaining manual tests.

## Browser checks

Follow the [quick start](../README.md#quick-start). Check a narrow viewport such as 360 px and a desktop viewport. Letter searches on the local server reach the public search function. Use synthetic input.

1. Choose three cells. Enter B and K with the middle cell blank. Confirm BOK appears.
2. Increase the length to eight, fill the last cell, shrink to three and expand again. The first three positions should remain intact and the last should be empty. Test rapid changes and reduced motion.
3. Try `ÄP?LE`, `?ÅT`, `Ö?A` and `ZZZZZ`. All suggestions must fit the pattern. The final query should show a clear empty state. A network failure should show a distinct error.
4. Choose ten cells and enter KANELBULLE without horizontal scrolling. **Nytt ord** should restore five empty cells and clear the clue.
5. Search for LEK with four cells and S first. Expect SPEL and SKOJ. Enter P in the second cell. Only SPEL should remain.
6. Try GÅS RUNT I MEKKA with four cells. KABA should match. A conflicting first letter must exclude it. Try an unknown clue and check that the app explains when only letters are used.

## Database checks

Follow the [import guide](../database/README.md) in an empty test environment with `anon` and `authenticated` roles. Use a connection permitted to switch to the client role. Run this read test after import.

```sql
begin;
set local role anon;
select public.kryssklart_sok('A?G??', 0);
select public.kryssklart_sok('A?G??', 12);
select public.kryssklart_sok('ZZZZZ', 0);
select has_table_privilege(current_user, 'kryssklart.ord', 'select');
rollback;
```

Repeat with `authenticated`. Check for at most twelve matching words per page, identical totals for the same pattern and no overlap between pages. ZZZZZ should return zero matches. The privilege check should return `false`. Test invalid characters and negative offsets separately. For upgrades, exercise the prior version, the migration and rollback in the test environment.

## Evaluating clues

Use the same sample and settings before and after each change. Exclude entire evaluation puzzles from imports. Count duplicate images once. Report exclusions, the number of tested clues and both gains and losses.

- **Direct hit rate** measures how often the answer appears among clue suggestions given the wording and length alone. Report multiword clues separately.
- **Dictionary coverage** measures how many filled answers occur in the word list.
- **Letter search** measures how often the answer appears in the first twelve results given the first and last letters for answers at least four cells long.

[The initial evaluation](https://github.com/Tursut/Kryssklart/issues/7) used a small sample. Private answer keys stay outside the repository. Use independent puzzles for fresh evaluations. The percentage of searches returning any results in Mixpanel measures a different outcome.
