# Tasks

## 1. One rule for current result files

- [ ] 1.1 In `toolkit/commands/jois-code/archive.md` (step 3, step 4 and Resuming), `jois-git/write-pr.md` and `jois-git/update-pr.md`, add the slice's `tasks.md` to the paths that don't count, and bump each `version` and `last_updated`. Update the matching assertions in `toolkit/tests/test_archive_command.py` and `test_pr_commands.py`. Verify: each place names `ARCHIVED.md`, `source.json` and `tasks.md` together.
- [ ] 1.2 In `toolkit/commands/jois-code/run.md` (the stage table of the slice form) and `apply.md` (the next-command line of step 11 and step 2 of Fix mode), replace "equals `git rev-parse HEAD`" with the shared rule. Add `Bash(git diff:*)` to run's `allowed-tools` and `Bash(git merge-base:*)` to apply's, bump both versions, and update the expected tool lists in the tests. Verify: a new test in `toolkit/tests/` fails when any of the five commands drops one of the ignored paths.
- [ ] 1.3 Docs task: modified `wiki/user-guide/Story-To-Code.md` (say which later changes leave a record current) and modified `wiki/contributing/toolkit/Command-Details.md` (the apply, run and archive paragraphs). Verify: `python scripts/check_docs.py`.

## 2. The slice review records review.md

- [ ] 2.1 In `toolkit/commands/jois-code/review.md`, add the step that writes `review.md` for the slice form, as the design says, add `Write(**/slices/*/review.md)` to `allowed-tools`, update "Files this command writes" and the description, and bump the version. Update `toolkit/tests/test_review_command.py`. Verify: tests cover the two conditions for writing, the header lines and that PR and change targets write nothing.
- [ ] 2.2 Name `/jois-code:review` as a second writer of `review.md` in `viewer/shared/skill-support/plans-files.ts` and `viewer/shared/guidelines/plans-files.md`, then run `node viewer/scripts/sync-skill-logic.ts`. Verify: the generated `plans-files.md` under `toolkit/skills/` names both commands.
- [ ] 2.3 Docs task: modified `wiki/contributing/toolkit/Command-Details.md` (the review paragraph) and modified `wiki/user-guide/Story-To-Code.md` (who writes `review.md`). Verify: `python scripts/check_docs.py`.
- [ ] 2.4 Run the project's test commands for the whole change and fix any failure. Verify: from `viewer/`, `npm run lint`, `npm run typecheck` and `npm test`; from `toolkit/`, `python check_toolkit.py` and `python -m pytest`; and `node --test` on `toolkit/tests/story/*.test.mjs` by absolute path.
