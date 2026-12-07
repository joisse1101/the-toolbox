# Tasks

## 1. Commit rule

- [x] 1.1 In `toolkit/rules/jois-git-commit-hygiene.md`, add one sentence to the Push section: `/jois-git:land` pushes a restacked branch without the word only when `git range-diff` shows every commit unchanged and the push uses `--force-with-lease` with the expected old head; keep "a `git push` needs the user's confirmation word, in every flow" for every other push; raise `metadata.version` and `last_updated`. Verify: `toolkit/tests/test_commit_rule.py` gains tests that the Push section names `/jois-git:land`, `range-diff` and `--force-with-lease`, still names no other command, and still says every other push needs the word, and they pass.

## 2. Land command

- [ ] 2.1 Create `toolkit/commands/jois-git/land.md` with `disable-model-invocation: true`, `metadata`, the same merge-blocking hook expression as `update-pr.md`, and `allowed-tools` for `git status`, `git fetch`, `git rebase`, `git range-diff`, `git rev-parse`, `git log`, `git merge-base`, `git ls-remote`, `git push`, `git merge`, `git branch`, `git cat-file`, `Skill`, and the `gh pr list`, `gh pr view`, `gh pr edit`, `gh repo view` calls with their `glab mr` twins. Copy the Host section of `update-pr.md` unchanged. Verify: `toolkit/tests/test_land_command.py` (new) asserts the front matter, the flag, the hook expression, a `glab` twin for every `gh` entry, that no allowed tool merges and that the Host section equals the one in `update-pr.md`; `python toolkit/check_toolkit.py` passes without adding the file to `MODEL_STARTABLE_COMMANDS`.
- [ ] 2.2 Write the steps in `land.md`: `git fetch`; stop on a dirty worktree; list the user's open PRs and build each chain of bases; mark a PR for restack when its base PR has merged on the host; do nothing and say so when none is marked. Verify: `test_land_command.py` asserts each of these phrases and the "nothing merged changes nothing" line.
- [ ] 2.3 Write the restack and check steps: rebase each marked PR base to top with `git rebase --onto origin/<default> <old-base> <branch>`, rebase a PR above onto the rebased branch below it, run `git range-diff <old-base>..<old-head> origin/<default>..<new-head>`, push with `--force-with-lease=<branch>:<old-head>` and retarget the PR with no word only when every pair shows `=`, stop and ask for a new confirmation word on any `!`, `<` or `>`, and run `git rebase --abort` and stop that branch and those above it on a conflict. Verify: `test_land_command.py` asserts the base-to-top order, the lease form, the all-`=` condition, the word on a changed pair, the abort and that `--force` without a lease is never used.
- [ ] 2.4 Write the Never section (never merge, never `--force`, never delete a remote branch, never push before the check) and the summary (what was restacked, pushed, kept and why, and the `/loop <interval> /jois-git:land` line for watching). Verify: `test_land_command.py` asserts each Never line and the loop line.
- [ ] 2.5 Add the real-git check: `toolkit/tests/test_land_range_diff.py` builds a temporary bare remote and a three-commit stack under pytest's `tmp_path` (never `.scratch/`), squash-merges the base commit on the remote's default branch, restacks with `git rebase --onto`, and asserts `git range-diff` marks every pair `=` for an untouched restack and a changed pair when a commit was edited. Verify: the test passes with `python -m pytest toolkit/tests/test_land_range_diff.py` through `toolkit/.venv` and pushes to no real host.

## 3. Tidy-up

- [ ] 3.1 In `land.md`, write the tidy-up steps: move local `<default>` with `git merge --ff-only origin/<default>` (or `git branch -f` when it is not checked out and is an ancestor), leave a diverged one alone and say so, delete a local branch whose PR merged only when its tip equals the PR's last head commit on the host, then with `git branch -D` (a squash-merged branch is never an ancestor, so `-d` refuses it), never delete a remote branch. Verify: `test_land_command.py` asserts the `--ff-only` form, the tip-equals-last-head condition before `git branch -D`, the diverged case and that no `git push --delete` or `git push origin :<branch>` appears.
- [ ] 3.2 Write the cleanup step: for each slice whose `ARCHIVED.md` is on `origin/<default>` (`git cat-file -e origin/<default>:<path>/ARCHIVED.md`) while working files remain, start `/jois-code:archive cleanup <backlog>/<slice>` through the Skill tool, and delete no file itself. Verify: `test_land_command.py` asserts the cat-file check, the Skill start, the skip for a reduced slice and that archive still asks Delete or Keep.
- [ ] 3.3 Extend `test_land_range_diff.py` with a tidy-up case on the same temporary remote: a fast-forwardable local default moves, a diverged one stays, and a merged branch with an extra local commit is not deletable by the tip check. Verify: `python -m pytest toolkit/tests/test_land_range_diff.py` passes.

## 4. Update-pr and write-pr

- [x] 4.1 In `toolkit/commands/jois-git/update-pr.md`, add one line to step 3 (Restack?) and the presentation that `/jois-git:land` restacks a whole stack; keep the flag, the hook and the single-branch restack; raise `metadata`. Verify: `toolkit/tests/test_pr_commands.py` gains a test that `update-pr.md` names `/jois-git:land` and still carries `disable-model-invocation: true`, and passes.
- [x] 4.2 In `toolkit/commands/jois-git/write-pr.md`, change step 3 and step 8 so that a group that depends on no other group is based on `<default>` directly, only a dependent group is based on the previous group, and the stack summary points to `/jois-git:land` for the restack; raise `metadata`. Keep the shared PR body sections identical with `update-pr.md`. Verify: `test_pr_commands.py` gains tests for the independent-group rule and the pointer, and `python toolkit/check_toolkit.py` passes.

## 5. Wiki

- [ ] 5.1 In `wiki/toolkit/Command-Details.md`, add a `/jois-git:land` section (what it does, the range-diff check, the word only on a change, the tidy-up, the `/loop` watcher) and update the update-pr and write-pr text. Verify: `python scripts/check_docs.py` passes.
- [ ] 5.2 In `wiki/toolkit/Rules.md`, describe the push exception beside the apply and archive commit exception. Verify: `python scripts/check_docs.py` passes.
- [ ] 5.3 In `wiki/Story-To-Code.md`, add the land step after "Open the PR" (after the merge, run `/jois-git:land` or watch with `/loop`). Verify: `python scripts/check_docs.py` passes.
- [ ] 5.4 In `wiki/toolkit/Toolkit-Guide.md`, add the command row and raise the command counts (sixteen to seventeen, in the Commands intro and the counts note), and update the namespace count text if it changes. Verify: `python scripts/check_docs.py` passes and the listing of `toolkit/commands/` matches the stated count.

## 6. Integration

- [ ] 6.1 Run `python toolkit/check_toolkit.py` and `python -m pytest` from `toolkit/` through `toolkit/.venv`, `node --test` on `toolkit/tests/story/*.test.mjs` and `toolkit/tests/protect/*.test.mjs`, `npm test`, `npm run lint` and `npm run typecheck` from `viewer/`, and `python scripts/check_docs.py` from the repo root, and complete any fixes the failures need. Verify: every command exits 0.
- [ ] 6.2 Live test against a mock remote. Build a bare repo under `.scratch/mock-remote/` and a clone under `.scratch/mock-app/`, create a three-PR stack as three branches (each based on the one before), squash-merge the first into the remote's default branch, and run `/jois-git:land` in the clone for two cases: an untouched stack, and one where a lower commit was edited. No real host is used, so the host's PR state (merged or open, base branch, last head commit) needs a stub of `gh` or `glab` placed first on the PATH of that session, backed by a small file of mock PR numbers. Verify: the untouched stack is pushed to the mock remote with the lease and no word, the edited one stops at the word, a second run changes nothing, and `.scratch/` is removed afterwards.

## Workflow follow-up

- Reinstall the changed command, the new command and the commit rule globally with `Install-Toolkit.ps1` after the user agrees, because that writes to `~/.claude`.
- Archive the change after the PR review.
