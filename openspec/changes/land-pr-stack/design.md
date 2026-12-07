# Design

## Context

See proposal.md for the motivation. Three facts about the current commands shape the approach:

- `write-pr` bases each group of a split on the group before it, and prints the restack steps for the user to run. `update-pr` restacks only the branch the user is on, behind one confirmation word. Both carry `disable-model-invocation: true` and the merge-blocking hook.
- `check_toolkit.py` requires that flag on every command except the ones in `MODEL_STARTABLE_COMMANDS`, and keeps the shared PR body sections of `write-pr.md` and `update-pr.md` identical.
- The commit rule says a `git push` needs the confirmation word "in every flow". A restack push is the only push this change wants to release, and only when the code can prove the PR's changes did not move.

The merged PR is squash-merged, so its commits are new on the default branch and a plain ancestor check says nothing about it. The host is the source of truth for "merged". The requirements are in the delta specs: `pr-stack-landing`, `toolkit-skills` and `toolkit-coding-standards`.

## Goals / Non-Goals

**Goals:**

- One command restacks every PR above a merged one, with no word when nothing changed.
- A stopped run is safe to start again, so a timer can run it.
- Tidy-up never loses unpublished work.

**Non-Goals:**

- Merging a PR, or turning on auto-merge. The user merges, and the hook stays.
- Running without the user's session (a cron job, a hosted agent, a CI job).
- Changing how `write-pr` opens PRs, beyond basing independent groups on the default branch.

## Decisions

### A new command `/jois-git:land` keeps the manual-only flag

The command is `toolkit/commands/jois-git/land.md` and carries `disable-model-invocation: true`. The watcher is `/loop <interval> /jois-git:land`, typed by the user. `/loop` sends the slash command as a typed prompt, so the Skill tool never starts it and the flag does not get in the way. Nothing joins `MODEL_STARTABLE_COMMANDS`.

Rejected: removing the flag from `update-pr` so the watcher can call it. It would make a command that also edits titles and bodies startable by Claude, which is a larger surface than the restack needs, and it would still need new text for the whole-stack and tidy-up behavior. `update-pr` stays as it is and gains one pointer line.

### Merged means "the base PR has merged on the host"

For each open PR of the user, the command asks the host for the PR whose head is its base branch and reads its state. This is the same signal `update-pr` uses today, and it works after a squash merge. `gh pr list` and `glab mr list` give both sides on both hosts, so the calls come from the host table the PR commands already share.

Rejected: `git merge-base --is-ancestor`, which fails after a squash merge, and patch-id matching, which breaks when the squash combines commits.

### The restack runs base to top, and range-diff decides whether the word is needed

For every PR whose base PR has merged, from the lowest in the chain upward, the command runs `git rebase --onto origin/<default> <old-base> <branch>`. A PR above it is rebased onto the rebased branch below it, with the old head of that lower branch as `<old-base>`. Then it runs `git range-diff <old-base>..<old-head> origin/<default>..<new-head>` (for a PR above, the lower branch's old and new heads replace `origin/<default>`).

`range-diff` pairs commits before and after and marks each pair. `=` means the same patch. Any of `!`, `<` or `>` means a commit changed, was dropped or was added, which happens when the squash merge touched the same lines or the rebase resolved something. The command pushes without the word only when every pair is `=`, and the push uses `--force-with-lease=<branch>:<old-head>`, so a push from another place makes it fail instead of overwriting it. On any changed pair the command stops before that branch and asks for the word, as `update-pr` does.

On a conflict it runs `git rebase --abort`, leaves the branch as it was, and stops for that branch and every branch above it, because they depend on it.

Rejected: always asking for the word. It is the cost the change removes, and an all-`=` result is a precise statement that the PR's content is the same. Rejected: comparing `git diff` of the old and new head. It would flag a change in the base's own content that the PR did not touch, so it would ask for the word too often.

### The commit rule gets one narrow push exception

The Push section keeps "a `git push` needs the word, in every flow", and adds one sentence: `/jois-git:land` pushes a restacked branch without the word only when `git range-diff` shows every commit unchanged and the push uses `--force-with-lease` with the expected old head. The rule names no other condition of the command, as it does for apply and archive. A test checks that the rule still says every other push needs the word.

### Tidy-up never discards unpublished work

After the restack the command moves local `<default>` with `git merge --ff-only origin/<default>` when `<default>` is checked out, or with `git branch -f` when it is not checked out and is an ancestor of `origin/<default>`. A diverged `<default>` is left alone and reported.

It deletes a local branch whose PR merged only when the branch tip equals the PR's last head commit on the host. A tip that differs means local commits that were never pushed, so the branch is kept and named. It never deletes a remote branch: the host's "delete source branch" option is the user's choice, and deleting a base branch closes the PRs based on it on GitLab.

Once the tip check passes it deletes with `git branch -D`, because after a squash merge the branch is never an ancestor of `<default>` and `git branch -d` always refuses it. Rejected: `git branch -D` without the tip check. It would drop commits the user made after the last push.

### Archive cleanup is started through the Skill tool

For each slice whose `ARCHIVED.md` is on `origin/<default>` (the merge signal archive's own cleanup mode uses) while working files remain, the command starts `/jois-code:archive cleanup <backlog>/<slice>`. Archive is model-startable since `autonomous-slice-run`, and it still asks "Delete them" or "Keep them", so the delete stays the user's decision. The command never deletes a slice file itself.

Rejected: a delete in `land`. It would duplicate archive's tracked and untracked handling and its commit rule.

### `write-pr` bases independent groups on the default branch

When it splits, a group that depends on no other group is based on `<default>` directly, so that PR is never part of a stack. Only a real dependency keeps the previous group as base. This is the cheapest way to cut the number of restacks, and it needs no new command.

### Tests use text checks and one real-git check

Text tests in `toolkit/tests/` cover `land.md` (new `test_land_command.py`), the update-pr pointer and write-pr rule (`test_pr_commands.py`) and the commit rule (`test_commit_rule.py`). One pytest runs real `git` on a temporary bare remote in pytest's default temp folder (never `.scratch/`, because git ignores that folder) and shows the range-diff check marks an unchanged restack all `=` and an edited one as changed. No test pushes to a real host. The host's PR state is the one thing git cannot give, so the live test uses a stub for it.

## Risks / Trade-offs

- [A force-push sends a branch the user did not look at] -> only when every pair is `=`, the lease names the old head, and the command prints each push in its summary.
- [The loop runs while the user edits a branch] -> the dirty-worktree check stops it, and the lease fails if the remote moved.
- [A squash merge that edits a commit makes `range-diff` show `!`] -> the command stops and asks for the word, which is the safe direction.
- [Host rate limits on a frequent loop] -> a run with nothing merged makes only list calls, and the user picks the interval.
- [The commit rule's exception grows] -> the rule names one command and one proof, and the tests fail if another command is named.

## Open Questions

- Whether to suggest an interval in the wiki for `/loop`. It can be answered when the docs are written and changes no spec.
