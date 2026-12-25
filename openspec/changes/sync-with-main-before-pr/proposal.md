# Proposal

Depends on: none

## Why

`/jois-git:write-pr` fetches the default branch but never says that it has moved, so a PR can open out of sync and the user has to ask for a rebase and a new test run by hand. This is routine work, and every flow (OpenSpec changes, story slices and work with no plan) ends in `write-pr`, so one check there covers them all. The default branch also moves while a PR is open, so `/jois-git:update-pr` needs the same check.

## What Changes

- `write-pr` checks whether the default branch has commits the branch lacks. When it has, it rebases the branch locally, before it presents the PR and without asking.
- `write-pr` runs the documented tests without asking when the branch was rebased, or when no source gives a result. A failed run stops the command before the confirmation word.
- `write-pr stack` moves the whole stack before it presents it, and tests the top branch of each stack.
- `update-pr` does the same check for an open PR whose base is the default branch. The force-push still waits for the word.
- A rebase that conflicts is undone and its files are named. A branch that is pushed without a PR, holds a merge commit, or has other work on top of it is left alone with a warning. Uncommitted changes stop the command.
- `write-pr`, `update-pr` and `/jois-code:run` accept a slice's validation and review records after a rebase that left the commits unchanged. The PR body says the validation ran before the rebase.
- The commit rule names `update-pr` as a command that may rebase a pushed branch locally. Every push it makes still needs the word.

The confirmation word before every push stays. Archive, validate and `/jois-git:land` do not change.

## Capabilities

### New Capabilities
- `pr-branch-sync`: how the PR commands bring a branch up to date with the default branch and retest it before they present a PR.

### Modified Capabilities
- `toolkit-skills`: missing tests are run without an offer, `update-pr` may rebase locally before the word, the shared sections include the sync section, and result files survive an unchanged rebase.
- `pr-stack-opening`: a stack is moved and tested before the word, also when its base was not merged but the default branch moved.
- `code-slice-run`: the run stops when the PR stage stops on a conflict or a failed test, and accepts a rebased record.
- `toolkit-coding-standards`: the pushed-history rule names the local rebase of `update-pr`.

## Impact

- Commands: `toolkit/commands/jois-git/write-pr.md`, `toolkit/commands/jois-git/update-pr.md`, `toolkit/commands/jois-code/run.md`.
- Rule: `toolkit/rules/jois-git-commit-hygiene.md`.
- Check: `toolkit/check_toolkit.py` compares the new shared section.
- Tests: `toolkit/tests/test_pr_commands.py`, `test_run_command.py`, `test_commit_rule.py`, `test_check_toolkit.py`, `test_write_pr_stack_git.py`, and a new `test_pr_branch_sync_git.py`.
- Users reinstall the `jois-git` and `jois-code` commands and the commit rule together.

Wiki pages:

- modified wiki/contributing/toolkit/Command-Details.md
- modified wiki/user-guide/toolkit/Task-Recipes.md
- modified wiki/user-guide/toolkit/Toolkit-Guide.md
- modified wiki/user-guide/Story-To-Code.md
