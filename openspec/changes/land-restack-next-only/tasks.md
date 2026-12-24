# Tasks

## 1. Shared old-base rules

- [x] 1.1 Add the `## Old base` section after `## Steps` in `toolkit/commands/jois-git/land.md`: the two rules, the choice nearest the tip, the already-restacked test on the merge commit, the trace of every commit below the old base, and the stop with a question. Verify: the section states each rule of design.md with its git command.
- [x] 1.2 Copy the section word for word into `toolkit/commands/jois-git/update-pr.md`, after `## Steps`. Verify: `git diff --no-index` of the two sections is empty.
- [x] 1.3 Make `toolkit/check_toolkit.py` compare the `Old base` section of `land.md` and `update-pr.md`, beside the existing `SHARED_PR_SECTIONS` check, and add a test that a changed copy is reported. Verify: `python check_toolkit.py` in `toolkit/` passes, and the new test fails when the check is removed.
- [x] 1.4 Add real-git tests to `toolkit/tests/test_land_range_diff.py` for the old base: a base never rebased, a base restacked earlier, a base that gained a commit, a base whose commit content changed, an already restacked branch, no match, and an untraced commit below the old base. Verify: each scenario of the two added requirements in `specs/pr-stack-landing/spec.md` has a test.

## 2. Land restacks the next PR only

- [x] 2.1 Change steps 2 and 3 of `land.md`: mark only a PR whose base PR has merged, list the PRs above as waiting, read the merge commit of each landing (`mergeCommit` on GitHub, `squash_commit_sha` or `merge_commit_sha` on GitLab, checked against the GitLab API documentation), and take `<old-base>` from the Old base section. Verify: the steps match "Land finds the stacks that need a restack".
- [x] 2.2 Change steps 4 to 6 of `land.md`: always rebase onto `origin/<default>`, remove the rebase onto a branch below, change the base before the push, put the base and the branch back when the push fails, and stop only the PR concerned. Verify: no text about a rebased branch below is left, and the steps match "An unchanged restack is published without the word".
- [x] 2.3 Change step 9, the introduction and the `description` of `land.md`: list the waiting PRs with the note on their page, and the kept commits and old base of each restack. Raise `metadata.version` and `last_updated`. Verify: `python check_toolkit.py` passes.
- [x] 2.4 Update `toolkit/tests/test_land_command.py` to the new text, and replace the two-branch `restack` helper of `test_land_range_diff.py` with a landing in two runs: merge 1, restack 2 only, merge 2, restack 3. Verify: a test shows that branch 3 is untouched by the first run and holds only its own commits after the second.
- [x] 2.5 Docs task: modified `wiki/contributing/toolkit/Command-Details.md` (the `/jois-git:land` section), modified `wiki/user-guide/toolkit/Toolkit-Guide.md` (the `/jois-git:land` row) and modified `wiki/user-guide/toolkit/Task-Recipes.md` (the stack recipe: only the next PR moves, and the ones above show extra changes until their turn). Verify: `python scripts/check_docs.py`.

## 3. Update-pr follows the same rules

- [x] 3.1 Change steps 3 and 4 of `update-pr.md`: find `<old-base>` by the Old base section, list the merged PRs it needs, and on a restack read the commits and the size from `<old-base>..HEAD`. Verify: the steps match "Update-pr finds the old base by the rules of land".
- [x] 3.2 Change steps 8 to 10 of `update-pr.md`: name the old base, change the base before the push, put the base and the branch back when the push fails, call the branch `<old-base-branch>`, and say in steps 3 and 8 that `/jois-git:land` restacks a stack one PR after each merge. Raise `metadata.version` and `last_updated`. Verify: `<old-base>` names only a commit in the file.
- [x] 3.3 Update `toolkit/tests/test_pr_commands.py` for the order of the two calls, the put-back, the commit range and the branch name. Verify: each scenario of `specs/toolkit-skills/spec.md` that the command text can show has an assertion.
- [x] 3.4 Docs task: modified `wiki/contributing/toolkit/Command-Details.md` (the `/jois-git:update-pr` section: the shared rules, the order, and the copied section that the check compares) and modified `wiki/user-guide/Story-To-Code.md` (the sentence on what `/jois-git:land` moves after a merge). Verify: `python scripts/check_docs.py`.
- [x] 3.5 Run the project's test commands for the whole change and fix what fails. Verify: `cd toolkit; python check_toolkit.py; python -m pytest`, `node --test toolkit/tests/story/*.test.mjs`, `node --test toolkit/tests/protect/*.test.mjs`, and `npm run lint`, `npm run typecheck` and `npm test` in `viewer/` all exit with code 0.

## Workflow follow-up

- After the merge, the user reinstalls the two commands. Do not write to the global install without asking.
- On the first real landing, check that the restacked commit has exactly one pull-request CI run. If it has none, the assumed cause in design.md is wrong.
