# Proposal

## Why

When `write-pr` splits a branch, each PR is based on the one before it, which makes a stack. The PRs are squash-merged, so after each merge every PR above it must be rebased onto the new `main` (restacked). `/jois-git:update-pr` restacks only the branch the user is on, needs a confirmation word for every push, runs only when the user starts it, and cleans nothing up. Three stacked PRs cost about six commands and three words of work that cannot go wrong.

## What Changes

### Restack the whole stack

After a merge, one run finds every open PR of the user whose base chain leads back to the merged PR, then rebases, pushes and retargets each in order.

Each restack is checked with `git range-diff`, which compares commits before and after a rebase. When the PR's changes are unchanged, the command pushes with `--force-with-lease` and asks for no confirmation word. On a conflict or a changed diff, it stops and asks for the word as today. The commit rule (`jois-git-commit-hygiene`) gains this narrow push exception, and every other push still needs the word.

### Tidy up after a merge

After the restack, the command sets local `main` to `origin/main` and deletes the local branches whose PR merged. It then runs archive's cleanup mode (added by `autonomous-slice-run`) for each slice whose PR merged.

### Watch for merges

The user starts a watcher by typing `/loop <interval> /jois-git:land`. Each run asks the host for merged PRs of the stack and, when none merged, changes nothing. The user still merges, and the hook that blocks Claude from merging stays.

### Split less

`write-pr` bases a group that depends on no other group directly on `main`, so that PR never needs a restack.

Nothing in this change is breaking. The new command `/jois-git:land` keeps `disable-model-invocation: true`, and `/jois-git:update-pr` keeps its flag and its single-branch restack. It only gains a line that points to `/jois-git:land` for a whole stack.

## Capabilities

### New Capabilities
- `pr-stack-landing`: restacking every PR above a merged one, the `range-diff` check, the tidy-up after a merge, and the watcher.

### Modified Capabilities
- `toolkit-skills`: `update-pr` points to `/jois-git:land` for a stack, and `write-pr` bases independent groups on `main`.
- `toolkit-coding-standards`: the commit rule's push requirement gains the restack exception.

## Impact

The change adds one command, `toolkit/commands/jois-git/land.md` (`/jois-git:land`), and a new text test `toolkit/tests/test_land_command.py` plus one real-git test `toolkit/tests/test_land_range_diff.py`. It changes these files:

- `toolkit/commands/jois-git/update-pr.md`
- `toolkit/commands/jois-git/write-pr.md`
- `toolkit/rules/jois-git-commit-hygiene.md`
- the text tests `toolkit/tests/test_pr_commands.py` and `test_commit_rule.py`

The docs change on the PR commands page, the Rules page, `wiki/Story-To-Code.md` and the command count in `wiki/toolkit/Toolkit-Guide.md`. The command works on GitHub and GitLab, as the PR commands already do. Its tests use a temporary bare remote, and a live test uses a mock remote under `.scratch/`. No test pushes to a real host. It depends on `autonomous-slice-run` for archive's cleanup mode.
