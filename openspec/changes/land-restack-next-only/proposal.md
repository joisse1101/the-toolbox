# Proposal

Depends on: none

## Why

After each merge, `/jois-git:land` restacks every PR above the merged one. A restack moves a PR's own commits onto a new base. Only the PR directly above needs it: the ones higher up are restacked again after the next merge, so their CI runs and the tokens spent on them are thrown away.

The runs that matter can also be missing. When PRs 233, 234 and 235 landed as a stack, the final commits of 234 and 235 got no pull-request CI run. The likely cause is that `land` pushes before it changes the PR's base. At that moment the PR conflicts with its old base, and GitHub skips pull-request checks on a conflicting PR.

## What Changes

- `land` restacks only a PR whose base PR has merged. A PR whose base PR is still open is left untouched and listed as waiting.
- `land` and `update-pr` change the PR's base to the default branch before they push the restacked branch. When the push fails, they put the base back.
- `land` and `update-pr` find the old base, which is the last commit of a PR's branch that belongs to the merged PR, by one shared set of rules. The rules also work when the merged PR was itself rebased after the upper PR was built on it. When they give no safe answer, the command stops and asks.
- `update-pr` lists only the PR's own commits when it offers a restack, and no longer uses the name `<old-base>` for both a commit and a branch.

The cost is that a waiting PR's page also shows the changes of the PRs below it, and may show a conflict, until its turn comes. A conflict with the default branch is also found later than today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pr-stack-landing`: which PRs are restacked, how the old base is found, and the order of base change and push.
- `toolkit-skills`: the restack of `update-pr` uses the same old-base rules and the same order.

## Impact

- Commands: `toolkit/commands/jois-git/land.md` and `toolkit/commands/jois-git/update-pr.md`.
- Tests: `toolkit/tests/test_land_command.py`, `toolkit/tests/test_land_range_diff.py` and `toolkit/tests/test_pr_commands.py`.
- Check script: `toolkit/check_toolkit.py` compares the shared old-base section of the two commands.
- Allowed tools: `update-pr` gains `git cat-file`, `git rev-list` and `git switch`, which the old-base rules and the put-back need. `land` gains none.
- No CI workflow, hook or commit rule changes. The one push exception in `jois-git-commit-hygiene` stays as it is.
- The new behaviour reaches the user's sessions only after they reinstall the two commands.

Wiki pages:

- modified `wiki/contributing/toolkit/Command-Details.md`
- modified `wiki/user-guide/toolkit/Toolkit-Guide.md`
- modified `wiki/user-guide/toolkit/Task-Recipes.md`
- modified `wiki/user-guide/Story-To-Code.md`
