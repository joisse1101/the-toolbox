# Tasks

Each edited command, rule or script with a `metadata.version` gets a version bump and today's `last_updated` in its first task. "By the design" points to the section of design.md with the same subject.

## 1. Sync section for one branch

- [x] 1.1 Write `toolkit/tests/test_pr_branch_sync_git.py`, which runs the design's git commands on temporary repos with a bare local remote, in the style of `test_write_pr_stack_git.py` (shared templates, one copy per test). Cover: up to date, behind, conflict undone, tracked edit found, merge commit found, another branch on top against one at the same commit, squash-merged lower branch not replayed, and a branch emptied by the rebase. Verify: `python -m pytest tests/test_pr_branch_sync_git.py` in `toolkit/` passes (result: pytest tests/test_pr_branch_sync_git.py -> exit 0, 8 passed)
- [x] 1.2 Add the shared section "Sync with the default branch" to `write-pr.md` and `update-pr.md`, between "Unarchived work" and "Host", by the design. Call it in step 2 of `write-pr` and step 4 of `update-pr`, right after the Unarchived work section, and read the commits and size again after a rebase. Show its result, warnings and both tips in the presentation steps. Fix the Never lists and `allowed-tools` (`git reflog show`, `git range-diff`) to match. Verify: new assertions in `test_pr_commands.py` for the order of the checks, the stop on a conflict and the presentation pass (result: pytest tests/test_pr_commands.py tests/test_check_toolkit.py -> exit 0, 263 passed)
- [x] 1.3 Add the section to `SHARED_PR_SECTIONS` in `toolkit/check_toolkit.py` and its docstring, with a case in `test_check_toolkit.py`. Verify: that test passes, and `python check_toolkit.py` fails when one word of one copy is changed and passes when it is put back (result: the same run passed; check_toolkit.py -> exit 1 with one word changed, exit 0 after putting it back)

## 2. Tests without an offer

- [x] 2.1 Rewrite "Missing verification" in the shared Author Verification section: run the documented commands without asking, always after a rebase, reinstall changed dependencies inside the project, stop before the word on a failure with the old tip and the way back, go on only when the user says so. Say that a rebase makes earlier runs out of date. Fix step 5 of both commands and every "offer to run" that is left. Verify: assertions in `test_pr_commands.py` pass, and a search for "offer" in both files finds only the archive question and stack mode's choice (result: pytest tests/test_pr_commands.py tests/test_check_toolkit.py -> exit 0, 277 passed; no text offers a test run)

## 3. Update-pr

- [x] 3.1 In `update-pr.md`, let step 2 go on when the reflog and range-diff tests of the design both hold, and stop as before otherwise. Present the force-push with its range-diff, and push with `--force-with-lease=<branch>:<old-head>` after the word, before the body. Count a rebase as something to do. Verify: assertions in `test_pr_commands.py` pass (result: pytest tests/test_pr_commands.py -> exit 0, in a run of four files with 308 passed)
- [x] 3.2 Extend `test_pr_branch_sync_git.py` with: own rebase recognised, someone else's commit refused, a commit dropped by a reset refused, and the lease push refused when the remote moved. Verify: the file passes (result: pytest tests/test_pr_branch_sync_git.py -> exit 0, same run)
- [x] 3.3 Add the `update-pr` sentence to "Pushed history" in `toolkit/rules/jois-git-commit-hygiene.md`. Leave the Push section as it is. Verify: a new assertion in `test_commit_rule.py` passes, and so does the existing test that the Push section names only `/jois-git:land` (result: pytest tests/test_commit_rule.py -> exit 0, same run)

## 4. Records after a rebase

- [x] 4.1 Add the copy rule of the design to "Sources of a bullet" in both PR commands, with the wording that the validation ran before the rebase, and to the currency rule in `toolkit/commands/jois-code/run.md` (add `git range-diff` and `git rev-list` to its `allowed-tools`). Add the stops for a conflict, uncommitted changes and a failed test run to the Stops of `run.md`. Verify: assertions in `test_pr_commands.py` and `test_run_command.py` pass, and `test_current_commit_rule.py` still passes (result: pytest on the PR, run, currency, check and sync test files -> exit 0, 410 passed; check_toolkit.py -> exit 0)
- [x] 4.2 Extend `test_pr_branch_sync_git.py` with: record matched after a rebase, amended commit refused, two matching commits refused, and a record above a squash-merged lower branch matched. Verify: the file passes (result: pytest tests/test_pr_branch_sync_git.py -> exit 0, same run)

## 5. Stack mode

- [x] 5.1 Rewrite "Moving a branch", "Presenting the stack" and "Opening the stack" in `write-pr.md` by the design: move before the presentation, also when only the default branch moved, keep `=` and `!` pairs, move held-back branches along, leave a stack with a pushed or open branch, test each top branch and return to the starting branch. Update the tests of `test_pr_commands.py` that pin the old wording. Verify: that file passes (result: pytest tests/test_pr_commands.py -> exit 0, in a run of four files with 321 passed; check_toolkit.py -> exit 0)
- [x] 5.2 Extend `test_write_pr_stack_git.py` with: a two-branch stack behind the default branch, a conflict in the upper branch, and a pair marked `!` that stays moved. Verify: that file passes (result: pytest tests/test_write_pr_stack_git.py -> exit 0, same run)

## 6. Docs

- [x] 6.1 Docs task: modified wiki/contributing/toolkit/Command-Details.md, wiki/user-guide/toolkit/Task-Recipes.md, wiki/user-guide/toolkit/Toolkit-Guide.md and wiki/user-guide/Story-To-Code.md. Describe the check, when a branch is left alone, the test run without a question, the record rule after a rebase, the changed stack move and the reinstall. Correct each sentence that says tests are offered or that nothing is rebased before the word. Verify: `python scripts/check_docs.py` passes (result: python scripts/check_docs.py -> exit 0, docs check passed)

## 7. Integration

- [x] 7.1 Run both edited commands headless on Sonnet in mock repos under `.scratch/`, with a bare local remote and offline stand-ins for `gh`, never a real host. Make sure the session reads the edited files and not a global copy. Cover `write-pr` on a branch that is behind, `write-pr` with a conflict, and `update-pr` on an open PR that is behind. Check the remote before the word, then remove the mock repos. Verify: record per case what the remote held before and after the word, and name anything not covered (result: four headless cases, no tool denied. Before the word every remote was unchanged. After it: write-pr behind pushed feat/a and opened one PR; update-pr force-pushed the rebased feat/a with a lease and edited the PR; write-pr stack, added to the planned cases, pushed both branches and opened two PRs in order; the conflict case undid the rebase and named no word. Not covered: a failed test run, a slice's record, a rerun of update-pr without the word, the reasons to leave a branch alone, GitLab)
- [x] 7.2 Run the project's own test commands for the whole change and fix what fails. The independent suites may run side by side. Verify: `cd toolkit; python check_toolkit.py`, `cd toolkit; python -m pytest`, `node --test toolkit/tests/story/*.test.mjs` and `node --test toolkit/tests/protect/*.test.mjs` pass (result: check_toolkit.py -> exit 0; pytest -> exit 0, 1823 passed; node --test tests/story -> 1036 pass; node --test tests/protect -> 60 pass; check_docs.py -> exit 0)

## 8. Test suites that outlast the shell timeout

- [x] 8.1 In "Running the commands" and "Reading the results" of the shared Author Verification section, say that a command that can outlast the shell's longest timeout, or that the shell moved to the background, is waited for until it ends and its full output is read, and that only a run that was cut off counts as timed out. Say the same in one sentence of wiki/contributing/toolkit/Command-Details.md (Docs task: modified that page). Verify: a new assertion in `test_pr_commands.py` passes, and `python scripts/check_docs.py` passes (result: pytest tests/test_pr_commands.py tests/test_check_toolkit.py -> exit 0, 292 passed; check_toolkit.py and check_docs.py -> exit 0)
- [ ] 8.2 Run the project's own test commands for the whole change again and fix what fails. Verify: the commands of task 7.2 pass
