# Design

## Context

- `take-it-away.md` starts `/jois-code:run changes --approved <names>` in the user's session. The rules for order, branches and blocked changes are prose in `run.md`, under "The changes form", and switch branches in the user's checkout.
- `run-slices.md` already runs one background session per slice. Its trial, recorded in the archived change `run-several-slices`, showed that `claude --bg --permission-mode auto --strict-mcp-config` takes work to its archive commit, and that a session's log is no dependable record.
- `wait-for-session.mjs` knows nothing of slices. It reads any `Ready: ...` or `Blocked at ...: ...` line.
- `read-slice-queue.mjs` reads only slices. Its rules in `diagrams/slice-queue.js` (order, cycles, starting point, `wip` subjects) are pure and work on any key.
- Proposals are often untracked files, which a second worktree does not hold.
- No toolkit command may delete files with `rm`.

## Goals / Non-Goals

**Goals:**

- The state of each change is read from git by a tested script, not worked out by Claude from prose.
- `take-it-away slices` keeps its behaviour.

**Non-Goals:**

- Building two items at the same time, or mixing slices and changes in one run.
- Picking up changes that were proposed after the run started.
- Saving the conversation's plan to a file of its own.

## Decisions

### A command of its own

`run-changes.md` holds the queue, as `run-slices.md` does for slices. `run.md` is loaded into every change session, so the queue's text there would cost tokens in each one. One command for both kinds was rejected: slices have backlogs, `TBC` decisions and new plans, and changes have proposals to copy, so most sections would split in two.

The start line and the waiting steps are repeated in both files, because each must be complete by itself. A test compares the flags of the start line, so that they cannot drift apart.

### The scripts live in the plan skill folder

`read-change-queue.mjs` and `change-proposal.mjs` go beside `wait-for-session.mjs` in `jois-story-plan`, and reuse `diagrams/slice-queue.js`. The git reading that both queues need (refs, default branch, objects, build worktree, sessions) moves out of `read-slice-queue.mjs` into `queue-git.mjs`, with no change of behaviour. A new skill only for scripts was rejected, because it would need its own copy of the shared code.

The cost is that a project without a backlog needs the plan skill for `take-it-away`. The command checks for it and names the installer.

### Reading the queue

`read-change-queue.mjs [<name> ...] [--json]` writes nothing and does not fetch. Without names it reports every change that is active in the current folder or held by a `feat/` branch and not yet merged. It takes the first row that holds:

| What holds | State |
| --- | --- |
| The change is archived on the default branch | merged |
| It is archived on `feat/<name>`, whose newest subject does not say `wip` | ready |
| A session works in the build worktree on `feat/<name>` | being built |
| `feat/<name>` is checked out in another worktree | built elsewhere |
| The reason file of the change holds text | blocked |
| It is archived on `feat/<name>` under a `wip` commit | blocked: the user finishes it with a commit |
| A needed change is neither merged nor ready | waiting |
| Anything else | can start |

Archived means `openspec/changes/archive/<date>-<name>/`, with the date pattern matched in full, so that `add-a` is not found in `re-add-a`. The errors that stop are `unknown`, `cycle`, `conflict` (needs that no one branch holds), `unmet` (a need that is not named, merged or ready) and `foreign-branch` (`feat/<name>` without the change, but with commits of its own). A `feat/<name>` with neither was left by a run that stopped before the proposal commit, so its change counts as new. The output also holds the pairs that share a capability, whether the user's copy differs from the branch, the user's uncommitted files outside `openspec/changes/`, and the number of commits the default branch lacks.

The default branch is `origin/<default>` after a fetch, as for slices, because a local one is often behind.

### The build worktree is shared with the slice queue

Changes are built in `.trees/slice-queue` too. Packages and the environment file are then set up once. A session working there is seen by both commands, so they never build at the same time, which matters because many projects have fixed test ports and database names.

A second worktree was rejected because nothing would then stop both queues from running together. The change queue keeps its own files in `.scratch/change-queue/` of that worktree: `session.txt`, `answers.md` and `<name>.txt` with the reason of a blocked change. The slice queue never reads them. Each command already refuses to start over uncommitted edits that are not its own. `run-slices.md` changes in one place: it names the branch when what is being built is not a slice.

### Bringing the proposal over and removing the copy

`change-proposal.mjs` has two actions, both limited to `openspec/changes/<name>/`:

1. `copy <name> --to <build worktree>` copies the files that git does not ignore, tracked or not. It finishes a copy that was interrupted, and refuses when the target holds a file that is not the same.
2. The command commits the folder on `feat/<name>` as `docs(openspec): propose <name>`, before anything else is written there.
3. `remove <name> --commit <hash>` deletes the user's folder when every file in it is untracked and has the same git hash as in that commit. Otherwise it deletes nothing and prints each path that differs, is tracked or staged, is ignored, or is missing from the commit.

The comparison is with the proposal commit and not with the end of the branch, because apply ticks the tasks there. It uses `git hash-object --path`, so a difference in line endings only does not count. It also refuses a name that is not kebab-case and a folder that holds or is a link, so that it never deletes outside the change folder.

When the starting point already holds the change, for example because its proposal was merged, none of the three steps runs: the branch holds the change from its first commit. The reader reports this as `onStart`.

Removing the copy right after the commit was chosen over waiting for the merge: a copy that stays would be found by the next `openspec list` and would look active after the PR merged. When the branch already holds the change and the user has a different copy, the branch is built and the check message names the copy.

### Answers come after the removal

An answer is added to `decisions.md` on `feat/<name>` in a second commit, `docs(openspec): record answers for <name>`. In the proposal commit it would make the user's copy look edited. It is committed, because apply commits nothing while a file outside its concern is edited.

### The unattended form

The flag is `--unattended` and not `--no-pr`, because the change form never opens a PR. It follows "Running with --no-pr" of the slice form. The warnings of the last verify go into `decisions.md` as `- run: opsx:verify left warnings | fix or leave | leave | <short names>`, because verify writes no file and the session's log is not dependable. They must be there before archive moves the folder.

### Model

The sessions start with `--model opus`, and `--model` changes it, as for slices. Agents stay on Sonnet.

### Removing `run changes`

The section goes and three lines stay, which name the new command. `--approved` goes too, because the check message asks only when something is open.

## Risks / Trade-offs

- [A change builds on code that exists only on the user's branch] → The check message says how many commits the default branch lacks. The user can merge first.
- [The script deletes work] → It deletes all or nothing, only untracked files, only when each equals a commit, and tests cover each refusal.
- [An archive question blocks a change that `run changes` would have asked about] → The question is kept whole and asked at the next run. Changes that do not need it go on.
- [An old copy of a command is installed] → The command checks that the session lists `jois-code:run-changes` and that the description of `jois-code:run` mentions `--unattended`.
- [A real session was never run with the new flag] → The slice form of the same mechanism has been run. One live run follows after the reinstall, because a global copy of a command loads ahead of a project copy.
- [Reading git moved to a shared file breaks the slice queue] → The move is its own task group, and the existing slice queue tests must pass unchanged.

## Migration Plan

Merge, then reinstall the `jois-code` commands, the `jois-story-plan` skill and both rules with `Install-Toolkit.ps1`. That writes to the user's global folder, so the user runs it. A branch that `run changes` left unfinished or blocked is continued by the new command, because the names and the `wip` subject stay the same. To go back, reinstall the older version.
