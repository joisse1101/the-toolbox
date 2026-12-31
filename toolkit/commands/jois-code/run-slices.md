---
name: "JOIS: Run Slices"
description: "Start only when the user asks or from /jois-code:take-it-away. Build planned slices one after another to committed branches, each in a fresh session: `[<backlog> | <backlog>/<slice> ...]`, or `status`. Never pushes or opens a PR"
allowed-tools: Read, Glob, Write(**/slices/*/decisions.md), Edit(**/slices/*/decisions.md), Write(**/.scratch/slice-queue/*), Bash(node *jois-story-plan*read-slice-queue.mjs*), Bash(node *jois-story-plan*wait-for-session.mjs*), Bash(git remote), Bash(git fetch:*), Bash(git check-ignore:*), Bash(git log:*), Bash(git ls-tree:*), Bash(git ls-files:*), Bash(git worktree list:*), Bash(git worktree add --detach:*), Bash(git -C *slice-queue* status:*), Bash(git -C *slice-queue* switch:*), Bash(git -C *slice-queue* add -- *), Bash(git -C *slice-queue* commit -m *), Bash(cp *.env* *slice-queue*), Bash(claude agents:*), Bash(claude --bg:*), Bash(MSYS_NO_PATHCONV=1 claude --bg:*), Bash(claude stop:*), PowerShell(Push-Location:*), PowerShell(Pop-Location), PowerShell(claude --bg:*), PowerShell(claude stop:*), AskUserQuestion
metadata:
  version: "1.2.0"
  last_updated: "2026-12-31"
---

Build several planned slices one after another without the user. Each slice ends as a committed, archived branch `feat/<slice>`, built by its own fresh Claude session, while the user keeps working.

## Arguments

`/jois-code:run-slices [--model <model>] [<backlog> | <backlog>/<slice> ...]`, or `status`.

- A backlog name means each of its slices that is planned and not archived. No name means the same for every backlog.
- `--model` sets the model of the slice sessions. The default is `opus`, because nobody reviews between slices.
- `status` prints "The ready list" and stops. It changes nothing: no worktree, branch, file or session. The fetch only updates remote refs.

## Rules

- You only run the queue. Never implement a task, and never run a stage here.
- Never push, open, change or merge a PR, delete a branch, merge, rebase, reset or amend.
- Never change a file or a branch of the user's checkout. All work happens in the build worktree.
- Never start a session with a flag that turns permission checks off.
- Build one slice at a time. Start no session while another one is working in the build worktree.
- Stop only sessions that this queue started.
- The only commit you make is the `wip` commit of a blocked slice.
- Run each command as its own call, so that the pre-approved tools match it.

## Reading the queue

`<plan>` is the `jois-story-plan` skill folder that holds `read-slice-queue.mjs` and `wait-for-session.mjs`: `~/.claude/skills/jois-story-plan/` or this project's `.claude/skills/jois-story-plan/`. From the folder that holds `.plans`:

1. When `git remote` prints a name, run `git fetch`. The script never fetches.
2. `node <plan>/read-slice-queue.mjs <names> [--needs <backlog>/<slice>=<slice>,<slice>] --json`

Pass every confirmed `--needs` again on every call, because the script does not store it (`answers.md` below does). It adds to a `Depends on:` line, and an empty right side means "needs nothing".

| JSON field | Use |
| --- | --- |
| `order` | The run order. It includes blocked slices and slices that need the user |
| `slices[]` | `state`, `reason`, `needs`, `branch`, `branchExists`, `startFrom`, `missingFromBranch`, `openDecisions`, `preconditions`, `ready` |
| `buildWorktree` | `path`, `exists`, `branch`, `slice`, `uncommitted`, `working`, `sessions` |
| `dataFolder` | The `.plans` folder, from the repo root |
| `readyStack` | The ready branches, lowest first |
| `conflicts`, `overlaps` | For the check message |
| `errors` | `not-on-default`: say the plan must reach the default branch first, and go on. Any other (`unknown`, `ignored`, `cycle`, `same-branch`): show it and stop |
| `warnings` | A failed `claude agents` call: start no session |

Below, `<build>` is `buildWorktree.path`, and `<work>` is the folder in `<build>` that holds `.plans`.

## Project checks

Stop and name the reason before anything is created when one holds:

1. The session's skill list does not name `jois-code:run-slices`, `jois-code:apply`, `jois-code:validate`, `jois-code:archive` and `jois-code:run`, or the description of `jois-code:run` does not mention `--no-pr`: the installed copy is old. Name `Install-Toolkit.ps1`.
2. `<plan>` is not found: name `Install-Toolkit.ps1`.
3. `git check-ignore -q .trees/slice-queue/x` or `git check-ignore -q .scratch/x` fails: `.trees/` and `.scratch/` must be git-ignored.
4. The script reports an error that stops.

When `buildWorktree.working` is true, say which slice is being built (`buildWorktree.slice`) and start nothing. When `buildWorktree.slice` is empty, the session works on something that is no slice, such as a change of `/jois-code:run-changes`: name `buildWorktree.branch` instead.

## The check message

Before you create a branch, a worktree or a session, show one message:

- The order, and each slice's branch and starting point.
- The slices that will not start, with the reason.
- Each pair in `overlaps` with the shared files, as a likely merge conflict.
- Every open decision, each with your recommended answer.

These are open decisions:

| Open | Ask |
| --- | --- |
| `needs.source` is `missing` | Propose the needed slices from `preconditions`, to confirm |
| `conflicts` | Propose a `--needs` that puts the two needed slices in a chain |
| `openDecisions` (every `TBC`, also "TBC, not blocking") | The decision |
| A blocked slice whose `reason` is a question | That question |
| The build worktree lacks a local environment file | Copy it from this checkout? Find them with `git ls-files --others --ignored --exclude-standard -- ":(glob)**/.env*"`, leaving out a line that ends in `/`, which is a worktree. Never read or print their content |

Ask only when something is open, all at once: AskUserQuestion for up to four, else number them and end the turn. Start no slice before the answers. When nothing is open, go on without waiting. After a `--needs` answer, read the queue again. A slice whose decision the user leaves open is not started.

## The build worktree

One worktree, `<build>`, is used for every slice and kept for the next run. When `exists` is false, run `git worktree add --detach "<build>" <defaultBranch>`. Copy each environment file the user agreed to, to the same path in it.

Write every answer to `<build>/.scratch/slice-queue/answers.md` before the first start, because the conversation may be compacted or end: one line `<backlog>/<slice> | <the line for decisions.md, as "Starting a slice" gives it>` per decision, and one line `needs | <backlog>/<slice>=<slice>,<slice>` per confirmed `--needs`, and one line `env | <path> | no` per environment file the user does not want copied. Read the file at the start of a run and before each start. An answer in it is not asked again. Take a slice's lines out once the slice is ready.

When `uncommitted` is not empty, `order` puts `buildWorktree.slice` first, and it continues on those edits. When `order` does not start with it, stop and name the files.

`<build>/.scratch/slice-queue/session.txt` holds `<id> <backlog>/<slice>` of the session this queue started last. When the file is there at the start of a run and `buildWorktree.working` is false, that session ended while nobody listened: when its slice is not ready and has no text in its reason file, run `node <plan>/wait-for-session.mjs <id>` and write the reason file from it, as "A blocked slice" says, before the check message. Then run `claude stop <id>`, empty the file and go on. While it is true, stop no session. Name any other session in `buildWorktree.sessions` to the user.

## Starting a slice

Read the queue again before each start. Take the first slice of `order` that this run has not tried. Pass over one that needs a slice which is neither merged nor ready, one with an open decision that `answers.md` does not answer, and a new one that "New plans" does not add.

1. **Record without a finish.** When `branchExists`, `feat/<slice>` holds `ARCHIVED.md` and no `tasks.md`, in either place of the slice (`git ls-tree --name-only feat/<slice> -- <dataFolder>/<backlog>/slices/<slice>/ <dataFolder>/<backlog>/slices/archived/<slice>/`) and its newest subject says `wip` (`git log -1 --format=%s feat/<slice>`), start no session. Say the user finishes that branch with a commit of their own.
2. **Branch.** A resumed slice with uncommitted edits is on it already. Otherwise run `git -C "<build>" switch feat/<slice>` when `branchExists`, and `git -C "<build>" switch --no-track -c feat/<slice> <startFrom>` when not. A refused switch, or a `missingFromBranch` that is not empty (the user must rebase the branch), blocks the slice.
3. **Answers.** For each answer of this slice in `answers.md` that the file does not hold yet, add one line to `<build>/<dataFolder>/<backlog>/slices/<slice>/decisions.md`, keeping what is there:

   `- take-it-away: <question> | <options> | <choice> | answered by the user before the run`

   For a `TBC` row, `<question>` starts with its `answerPrefix`. Write `/` for any `|` inside a field. Leave the file uncommitted, tracked or not: apply ignores the slice folder when it checks for other edits, and archive records the line and removes the file.
4. When `<build>/.scratch/slice-queue/<backlog>--<slice>.txt` holds text, write it empty. An empty reason file does not block a slice.
5. **Start**, from `<work>`, with the PowerShell tool on Windows:

   ```
   Push-Location "<work>"; claude --bg --model <model> --permission-mode auto --strict-mcp-config --name slice-queue-<backlog>-<slice> "/jois-code:run slice <backlog>/<slice> --no-pr"; Pop-Location
   ```

   Elsewhere use Bash. Git Bash rewrites the leading `/` as a path, so keep the variable:

   ```
   (cd "<work>" && MSYS_NO_PATHCONV=1 claude --bg --model <model> --permission-mode auto --strict-mcp-config --name slice-queue-<backlog>-<slice> "/jois-code:run slice <backlog>/<slice> --no-pr")
   ```

   It prints `backgrounded · <id> · <name>`. `--strict-mcp-config` keeps a project's MCP server approval from stopping the session.

   `Workspace not trusted` ends the queue: tell the user to run `claude` once in the main checkout and accept the prompt. Never write the trust yourself. Any other failed start ends the queue with its output.
6. Write `<id> <backlog>/<slice>` to `session.txt`. Tell the user the slice, the id and `claude attach <id>`.

## Waiting and the end of a slice

Run `node <plan>/wait-for-session.mjs <id>` as a background command and end your turn. You are woken when it ends. It prints `outcome` (`waiting`, `ended`, `stopped`, `unknown` or `timeout`), `waitingFor`, `lastLine` and `tail`. On `timeout` (exit 3), run it again. On any other exit than 0, end the queue with its output and leave the session running.

After every other outcome:

1. Keep `lastLine`, `waitingFor` and `tail` from that output, then run `claude stop <id>`. A session that ended keeps its process, and a stopped one has no log left.
2. Read the queue again, and run `git -C "<build>" status --porcelain --untracked-files=all -- . ":(exclude).scratch"`.
3. The slice is done when its state is `ready` and that lists nothing. Whether it is ready comes from its branch, never from the log. Otherwise it is blocked. A `ready` one with files left is blocked at `archive`.
4. Go on with "Starting a slice".

## A blocked slice

Never retry it in this run. The slices that need it are not started, and the others go on.

1. `<stage>` is the one in the `Blocked at <stage>:` line, else `apply` while a task in its `tasks.md` is not ticked, `archive` when its `validation.md` says `Validated: yes`, and `validate` otherwise.
2. When the build worktree lists uncommitted files, stage each by explicit path (`git -C "<build>" add -- <path> ...`, without `.scratch/` and without a path already staged as removed or renamed away), then run `git -C "<build>" commit -m "chore(<slice>): wip, run stopped at <stage>" -- <path> ...` and name every path of that commit, the old path of a removed or renamed file included. Never use `git add .` or `-A`.
3. When that commit fails, show the output and end the queue. Stay on `feat/<slice>` and say so.
4. Write the reason to `<build>/.scratch/slice-queue/<backlog>--<slice>.txt`: `lastLine`, or, without one, `Blocked at <stage>:` with the question or error from `tail` and `waitingFor`. Keep a question and its options whole, because the next run asks it.

When `tail` shows that the usage limit is reached, do the steps above and end the queue.

## New plans

Only a run started without slice names picks up new ones. A slice that the check message did not show is added when its `needs.source` is `line` and `openDecisions` is empty. Any other new one is not started and is listed as needing the user.

## The end

When no slice is left to start, or the queue ends early, run `git -C "<build>" switch --detach` when `<build>` exists, so no `feat/` branch stays checked out there. The one exception is a failed `wip` commit, and a session left running. Then print the ready list.

## The ready list

List every slice of `slices[]` with its state: merged, ready, blocked, waiting, being built, built elsewhere, needs the user or can start, with its `reason`.

For each ready slice show from `ready`:

- The branch and its `base`.
- The validation result.
- `knownLimits`.
- `decisions` that do not start with `archive:`, and the count of those that do.
- With `movedAfterTest`, that it was tested before the branch was moved.

Then print one line with `readyStack`, when it is not empty:

```
/jois-git:write-pr stack <branch> <branch> ...
```

## Resuming

Run the command again. Merged and ready slices are passed over, because the state comes from the branches. A blocked slice goes on from its `wip` commit, after its question is answered.
