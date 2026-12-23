# Design

## Context

See proposal.md for the reason. The parts that shape the approach:

- `/jois-code:run slice` keeps all its state in the slice folder and must run in a main session, because its stages start subagents.
- `/jois-code:run changes` already has rules for order, branch starts, blocked work and resuming. The queue uses the same rules, so that both behave alike.
- `validation.md`, `review.md` and `decisions.md` may be git-ignored. They then exist only in the worktree that made them, until archive copies their facts into `ARCHIVED.md`.
- A branch that is checked out in one worktree cannot be moved from another, and `/jois-git:land` moves branches.
- `claude --bg` starts a background session, and `claude agents --json`, `logs`, `attach` and `stop` manage it. Seen in the help of version 2.1.357. How such a session behaves in a whole slice run is unchecked.

## Goals / Non-Goals

**Goals:**

- The user's session and checkout stay free while slices are built.
- Anything that decides state or order is a tested script, not a judgement made anew each time.

**Non-Goals:**

- Building slices at the same time. Test ports and database names are fixed in many projects, and dependent slices gain nothing from it.
- Pushing, opening PRs or clearing the stack.
- Queueing OpenSpec changes, which `/jois-code:run changes` does.

## Decisions

### A trial comes first

Group 1 tests whether a background session can take a slice of the sample repo to its archive commit without stopping for a permission. The rest depends on it. The two candidates, in order:

1. `claude --bg --permission-mode auto`. The user can open the session while it works.
2. `claude -p --permission-mode auto`, started as a background command. It ends by itself and returns a result, but it can only be opened after it ended, with `claude --resume`.

The specs name neither, so either one fits. If both fail, the work stops and the user decides. Turning permission checks off is not a candidate.

### A command of its own

`run-slices.md` holds the queue. `run.md` is loaded into every slice session, so the queue's text there would cost tokens in each of them. `take-it-away.md` only checks for the word `slices` and starts the command, so its own tool list stays as narrow as it is.

### Two scripts in the plan skill folder

The run command already uses scripts from that folder.

- `read-slice-queue.mjs [<backlog> | <backlog>/<slice> ...] [--needs <slice>=<slice>,...] [--json]` reads git and prints each slice's state, needs, branch, starting point, facts for the ready list, and the run order. It writes nothing. `--needs` carries the order that the user confirmed for slices without a `Depends on:` line.
- `wait-for-session.mjs <id>` ends when the session is no longer working. The queue runs it as a background command, so the user's session stays usable and Claude is called again when it ends.

### How a state is decided

The script takes the first row that holds. It reads committed files with `git ls-tree` and `git show`.

| What holds | State |
| --- | --- |
| The default branch holds `ARCHIVED.md` and no `tasks.md` for the slice | merged |
| `feat/<slice>`, or another local branch, holds the same, and its newest subject does not say `wip` | ready |
| A session is working in the build worktree on `feat/<slice>` | being built |
| `feat/<slice>` is checked out in another worktree, or another local branch has more ticked tasks | built elsewhere |
| A reason file exists for the slice | blocked |
| A needed slice is neither merged nor ready | waiting |
| It has no `Depends on:` line and no `--needs`, or a `TBC` decision with no answer | needs the user |
| Anything else | can start |

When several branches hold a slice's record, as in a stack, the lowest one counts. A slice finished on a branch with another name counts as ready on that branch, so slices that need it can start from there.

The default branch is `origin/<default>` after `git fetch`, because a local one is often behind. Without a remote it is the local one.

### The build worktree

It is `.trees/slice-queue`, created with `git worktree add --detach` and kept for the next run, so packages are installed once. `.trees/` must be git-ignored, or the command stops. A git-ignored file such as `.env` is copied from the user's checkout only when the user agrees in the check message, because it may hold secrets.

One worktree per slice was rejected. Each would need its own packages and environment file, and finished branches would stay checked out and block `land`. At the end the worktree is switched to no branch.

The reason of a blocked slice is kept in `.scratch/slice-queue/<backlog>--<slice>.txt` in that worktree. It is removed when the slice starts again.

### The model of a slice session

The queue passes `--model opus`. The benchmark of 8 December showed that a Sonnet session loses quality in the validate stage, and nobody reviews between slices here. The agents that the stages start stay on Sonnet. The user can add `--model sonnet` to the command.

### Blocked work

The `wip` commit follows the rule of `run changes`: staged by explicit path, on the slice's own branch, never pushed. The next run builds on it. The squash merge of the PR later removes it from the history, and a branch whose newest commit is `wip` never counts as ready.

### Answers

An answer from the check message is written to the slice's `decisions.md` in the build worktree, as `- take-it-away: <question> | <options> | <choice> | answered by the user before the run`. Archive copies it into `ARCHIVED.md` as it does with other entries.

## Risks / Trade-offs

- [A mistake in a lower slice spreads to those above it] → Every slice is validated and reviewed before the next starts. The ready list shows known limits and decisions, and the user reviews from the bottom up.
- [A permission prompt stops a session at night] → The session counts as blocked and independent slices go on. The trial lists what prompts.
- [Two independent slices change the same file or add a database migration with the same number] → They conflict at merge. The check message names independent slices whose task lists name the same files, and the user can add a dependency.
- [The user's session closes] → The current slice goes on, but no new one starts until the command is run again.
- [Usage limits are reached] → The slice counts as blocked and the run ends, because no other slice could go on.
- [An old copy of a command or rule is installed] → The command checks that the session lists `jois-code:run-slices` and that `run.md` knows `--no-pr`, and names the installer.

## Migration Plan

Merge `write-pr-stack` first. Then reinstall the commands, the plan skill and both rules together with `Install-Toolkit.ps1`. That writes to the user's global folder, so the user runs it. Existing slices keep working. To go back, reinstall the older version and remove the build worktree with `git worktree remove`.
