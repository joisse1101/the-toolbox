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

**Result of the trial (2026-12-23, Claude Code 2.1.357, Opus with Sonnet agents).** Candidate 1 works, so candidate 2 was not tried. The sample slice `habits/streaks` went from `planned` to its archive commit in two sessions, with nothing uncommitted. The installed run command without `--no-pr` was used, so the new flag is unchecked.

- **Start line:** `claude --bg --model opus --permission-mode auto --strict-mcp-config --name <name> "/jois-code:run slice <backlog>/<slice>"`, started in the build worktree. It prints `backgrounded · <id> · <name>`. In Git Bash the leading `/` of the prompt may be rewritten as a path, so the trial used PowerShell.
- **Trust:** `--bg` refuses a folder that is not trusted: it exits 1 with `Workspace not trusted`. Trusting the main checkout once also covered the new worktree inside it.
- **Project MCP servers:** without `--strict-mcp-config` the session stopped at once on the approval of an MCP server that a project file declares. With it, no such prompt came, and the artifact tools were still there.
- **Permissions:** no permission prompt stopped either session. Two questions did:
  - The review inside apply raised a decision that the plan marks `TBC, not blocking`. So every `TBC` counts as open, whatever is written beside it. The second session found the answer in `decisions.md` and did not ask again.
  - Archive asked what to do with `wiki/Future-Releases.md`, which still listed the feature as not built. No row of the plan covers that page, and archive has no default for such a contradiction, on purpose. (The wording of the question was not saved; this is read from `ARCHIVED.md` and the rule in `archive.md`.) A person answered in the attached session. In the queue this is a slice blocked at archive.
- **`claude agents --json`** (`--all` adds stopped sessions):

  | Session | `state` | `status` | `waitingFor` |
  | --- | --- | --- | --- |
  | working, or waiting for its own agents | `working` | `busy`, for a moment `idle` | none |
  | waits for a person | `blocked` | `waiting` | `input needed` |
  | ended its turn | `blocked` or `done` | `idle` | none |
  | after `claude stop` | `stopped` | none | none |

  So `state` alone tells whether a session works, and `waitingFor` tells a question from an end. The MCP approval at the start showed `blocked` with neither `status` nor `waitingFor`. A session that ended its turn keeps its process, so the queue must stop it.
- **Last line:** `claude logs <id>` prints the terminal screen with control codes, wrapped and partly repeated. The text can be read once the codes are removed, but it is no dependable record. So whether a slice is ready is read from its branch, and the log only supplies the reason of a blocked slice.
- **Left behind:** `claude stop` ends the session and not what its agents started. The first session was stopped while a validator ran, and that page server kept its port and its folder until it was stopped by hand.
- **Time and cost:** 32 and 17 minutes. The usage tracker had no price for these models, so no amount in dollars is known. The main session of the first run read about 4.3 million cached tokens, wrote about 0.15 million to the cache and ended with a context of 168 thousand tokens. Its eight agents and the second session are not in these figures.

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
| The reason file of the slice holds text | blocked |
| A needed slice is neither merged nor ready | waiting |
| It has no `Depends on:` line and no `--needs`, or a `TBC` decision with no answer | needs the user |
| Anything else | can start |

When several branches hold a slice's record, as in a stack, the lowest one counts. A slice finished on a branch with another name counts as ready on that branch, so slices that need it can start from there.

The default branch is `origin/<default>` after `git fetch`, because a local one is often behind. Without a remote it is the local one.

### The build worktree

It is `.trees/slice-queue`, created with `git worktree add --detach` and kept for the next run, so packages are installed once. `.trees/` must be git-ignored, or the command stops. A git-ignored file such as `.env` is copied from the user's checkout only when the user agrees in the check message, because it may hold secrets.

One worktree per slice was rejected. Each would need its own packages and environment file, and finished branches would stay checked out and block `land`. At the end the worktree is switched to no branch.

The reason of a blocked slice is kept in `.scratch/slice-queue/<backlog>--<slice>.txt` in that worktree. It is emptied when the slice starts again, because no toolkit command may delete files with `rm`.

### The model of a slice session

The queue passes `--model opus`. The benchmark of 8 December showed that a Sonnet session loses quality in the validate stage, and nobody reviews between slices here. The agents that the stages start stay on Sonnet. The user can add `--model sonnet` to the command.

### Blocked work

The `wip` commit follows the rule of `run changes`: staged by explicit path, on the slice's own branch, never pushed. The next run builds on it. The squash merge of the PR later removes it from the history, and a branch whose newest commit is `wip` never counts as ready.

### Answers

An answer from the check message is written to the slice's `decisions.md` in the build worktree, as `- take-it-away: <question> | <options> | <choice> | answered by the user before the run`. The question starts with the `D id` of the decision, or with the whole text of an open question, so that the script and archive can match it. Archive copies the line into `ARCHIVED.md` as it does with other entries, accepts the `TBC` decision it answers and writes the choice in its place.

## Risks / Trade-offs

- [A mistake in a lower slice spreads to those above it] → Every slice is validated and reviewed before the next starts. The ready list shows known limits and decisions, and the user reviews from the bottom up.
- [A permission prompt stops a session at night] → The session counts as blocked and independent slices go on. The trial lists what prompts.
- [Two independent slices change the same file or add a database migration with the same number] → They conflict at merge. The check message names independent slices whose task lists name the same files, and the user can add a dependency.
- [The user's session closes] → The current slice goes on, but no new one starts until the command is run again.
- [Usage limits are reached] → The slice counts as blocked and the run ends, because no other slice could go on.
- [An old copy of a command or rule is installed] → The command checks that the session lists `jois-code:run-slices` and that `run.md` knows `--no-pr`, and names the installer.

## Migration Plan

Merge `write-pr-stack` first. Then reinstall the commands, the plan skill and both rules together with `Install-Toolkit.ps1`. That writes to the user's global folder, so the user runs it. Existing slices keep working. To go back, reinstall the older version and remove the build worktree with `git worktree remove`.
