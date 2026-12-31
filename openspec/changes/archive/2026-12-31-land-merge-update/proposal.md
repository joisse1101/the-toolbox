# Proposal

Depends on: none

## Why

After each merge in a stack, `/jois-git:land` should get the next request ready without asking. It asks every time when a branch of the stack holds a merge of the default branch: the rebase drops that merge commit, the check counts it as a change, and a rebase can bring back conflicts that the merge commit had solved.

## What Changes

- `land` updates the next request by merging the default branch into it, instead of rebasing it. The remote branch only gains a commit, so branches and builds on top of it stay valid.
- The check compares the request's own changes before and after the update, instead of comparing commits with `git range-diff`. Same changes means a push without the confirmation word.
- **BREAKING**: `land` never force-pushes, not even with a lease. Its hook blocks every force form.
- The hook no longer mistakes an option of another command on the same line, such as `-F json`, for a force-push.
- `land` works from the remote branches and builds the update without a checkout, so an uncommitted edit no longer stops it.
- `land` reads up to 100 requests per list, because the default page of 20 to 30 can hide one.
- The commit rule's one push exception describes the new check in place of the rebase check.

`/jois-git:update-pr` keeps its rebase, and the shared old-base rules do not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pr-stack-landing`: the update is a merge, the check compares the request's own changes, the push is plain, and a dirty working tree no longer stops the run.
- `toolkit-coding-standards`: the push exception of the commit rule names the new check.

## Impact

- `toolkit/commands/jois-git/land.md`
- `toolkit/rules/jois-git-commit-hygiene.md`
- `toolkit/tests/test_land_command.py`, `toolkit/tests/test_land_range_diff.py`, `toolkit/tests/test_commit_rule.py`, and a new `toolkit/tests/test_land_merge_update.py`
- The user reinstalls the command and the rule together, because an old copy of the rule still asks for the word.

Wiki pages:

- modified wiki/contributing/toolkit/Command-Details.md
- modified wiki/user-guide/toolkit/Rules.md
- modified wiki/user-guide/toolkit/Toolkit-Guide.md
- modified wiki/user-guide/toolkit/Task-Recipes.md
- modified wiki/user-guide/Story-To-Code.md
