# Proposal

Depends on: none

## Why

A run of several changes or slices leaves a stack of finished branches, each built on the one below. `/jois-git:write-pr` cannot open them as they are: it groups the commits of one branch by concern and may cut new branches from them, so the user would open each request by hand.

## What Changes

- `/jois-git:write-pr stack [<branch> ...]` opens one PR (a merge request on GitLab) for each named branch and keeps the branches as they are. Without names it takes the current branch and every unmerged branch below it.
- Each PR is based on the nearest unmerged branch below it, or on the default branch when there is none.
- All PRs are shown together and one confirmation word opens them all, lowest first.
- When `write-pr` runs without `stack` on a branch that holds other unmerged local branches, it asks once whether to keep the branches or to group by concern.
- A branch below that already has an open PR is used as a base and gets no second PR.
- A branch whose lower branch was squash-merged before it had a PR is moved onto the default branch first, only when it was never pushed. `/jois-git:land` cannot do this, because it looks only at open PRs.
- Test results, decisions and scope are read from each branch, not from the checked-out files.

The way one branch is grouped by concern does not change. Clearing the opened stack stays with `/jois-git:land`.

## Capabilities

### New Capabilities

- `pr-stack-opening`: opening one PR per existing branch of a stack with a single confirmation.

### Modified Capabilities

- `toolkit-skills`: grouping by concern and the stop on an existing open PR do not apply in stack mode.

## Impact

- `toolkit/commands/jois-git/write-pr.md`: front matter, a new "Stack mode" section and the first step.
- `toolkit/tests/`: `test_pr_commands.py` and a new `test_write_pr_stack_git.py`.
- `/jois-git:update-pr` keeps its shared sections identical, so stack mode stays outside the "PR body template" and "Author Verification" sections.
- The installed copy of `write-pr` must be reinstalled before the new form works.

Wiki pages:

- modified wiki/user-guide/toolkit/Task-Recipes.md
- modified wiki/user-guide/toolkit/Toolkit-Guide.md
- modified wiki/contributing/toolkit/Command-Details.md
