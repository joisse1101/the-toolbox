# Tasks

## 1. Prove the method on a mock stack

- [x] 1.1 Create `toolkit/tests/test_land_merge_update.py` with real git on a bare remote under `tmp_path`, as `test_land_range_diff.py` does. Add helpers that follow design.md exactly: find the start, merge with `git merge-tree`, commit with `git commit-tree`, compare own changes with `git patch-id --verbatim`, push plainly. Move the old-base helpers and fixtures both files need into one shared helper module under `toolkit/tests/`, and leave every existing old-base test passing. If a case below fails because the method of design.md is wrong, stop and report it instead of changing the method. Verify: from `toolkit/`, `python -m pytest tests/test_land_merge_update.py tests/test_land_range_diff.py`.
- [x] 1.2 Cover these cases in the same file: a three-branch stack landed in two runs; a stack where `main` was merged into each branch with a conflict solved in the merge commit; `main` merged into the upper branch only; a merged request that gained a review fix the upper branch lacks, which must survive; an upper branch that edits lines of the merged request again; a neighbouring edit on `main` that stays unchanged; a whitespace-only difference that counts as changed; a binary file; a real conflict, which leaves every branch as it was. Verify: the same command.
- [x] 1.3 Cover the publishing cases: the old remote head is an ancestor of the new one, a moved remote refuses the push, a dirty working tree is untouched, a branch checked out in another worktree is not moved, and a second run finds the branch already updated. Verify: the same command.

## 2. Change the command

- [ ] 2.1 Rewrite steps 1 to 9, the intro and the Never section of `toolkit/commands/jois-git/land.md` as design.md says: the git version check, no dirty stop, lists of 100 with a note when one is full, the merge update, the own-changes check, the plain push, the local branch rule and the summary. Leave the `## Host` and `## Old base` sections byte-identical to update-pr. Update `allowed-tools` for `git merge-tree`, `git commit-tree`, `git diff`, `git patch-id` and `git version`, and drop what no step uses. Update the description and the version. Verify: from `toolkit/`, `python check_toolkit.py`.
- [ ] 2.2 Change the push part of the hook as design.md says, and extend `ALLOWED_PUSHES` and `BLOCKED_PUSHES` in `toolkit/tests/test_land_command.py`: the lease form is blocked, a plain push followed by `glab mr list -F json` on one line passes, and a plain push followed by a real force-push on one line is blocked. Verify: from `toolkit/`, `python -m pytest tests/test_land_command.py`.
- [ ] 2.3 Replace the text tests of the rebase, range-diff, lease, dirty stop and return step in `toolkit/tests/test_land_command.py` with tests of the new steps. Remove the tests of `toolkit/tests/test_land_range_diff.py` that show only the old restack method, and keep its old-base and tidy-up tests. Verify: from `toolkit/`, `python -m pytest tests/test_land_command.py tests/test_land_range_diff.py tests/test_pr_commands.py`.
- [ ] 2.4 Docs task: modified wiki/contributing/toolkit/Command-Details.md (the land section, with why it merges instead of rebasing), modified wiki/user-guide/toolkit/Toolkit-Guide.md, modified wiki/user-guide/toolkit/Task-Recipes.md and modified wiki/user-guide/Story-To-Code.md. Verify: `python scripts/check_docs.py`.

## 3. Change the commit rule

- [ ] 3.1 Replace the land bullet in the Push section of `toolkit/rules/jois-git-commit-hygiene.md` with the new exception and raise its version. Update `toolkit/tests/test_commit_rule.py`: the exception names the unchanged own changes and no force-push, and still names no other command. Verify: from `toolkit/`, `python -m pytest tests/test_commit_rule.py`.
- [ ] 3.2 Docs task: modified wiki/user-guide/toolkit/Rules.md, with the new exception and the note to reinstall the rule and the command together. Verify: `python scripts/check_docs.py`.

## 4. Whole change

- [ ] 4.1 Run the project's test commands for the whole change and fix what fails. Verify: from `toolkit/`, `python check_toolkit.py` and `python -m pytest`; from the repo root, `python scripts/check_docs.py`.
