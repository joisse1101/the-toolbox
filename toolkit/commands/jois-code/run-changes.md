---
name: "JOIS: Run Changes"
description: "Start only when the user asks or from /jois-code:take-it-away. Build OpenSpec changes one after another to committed branches, each in a fresh session: `[<name> ...]`, or `status`. Never pushes or opens a PR"
allowed-tools: Read, Glob, Write(**/openspec/changes/*/decisions.md), Edit(**/openspec/changes/*/decisions.md), Write(**/.scratch/change-queue/*), Edit(**/.scratch/change-queue/*), Bash(node *jois-story-plan*read-change-queue.mjs*), Bash(node *jois-story-plan*change-proposal.mjs*), Bash(node *jois-story-plan*wait-for-session.mjs*), Bash(openspec validate:*), Bash(openspec list:*), Bash(git remote), Bash(git fetch:*), Bash(git check-ignore:*), Bash(git log:*), Bash(git ls-files:*), Bash(git worktree list:*), Bash(git worktree add --detach:*), Bash(git -C *slice-queue* status:*), Bash(git -C *slice-queue* log:*), Bash(git -C *slice-queue* switch:*), Bash(git -C *slice-queue* add -- *), Bash(git -C *slice-queue* commit -m *), Bash(cp *.env* *slice-queue*), Bash(claude agents:*), Bash(claude --bg:*), Bash(MSYS_NO_PATHCONV=1 claude --bg:*), Bash(claude stop:*), PowerShell(Push-Location:*), PowerShell(Pop-Location), PowerShell(claude --bg:*), PowerShell(claude stop:*), AskUserQuestion
metadata:
  version: "1.0.0"
  last_updated: "2026-12-31"
---

Build several OpenSpec changes one after another without the user. Each change ends as a committed, archived branch `feat/<name>`, built by its own fresh Claude session, while the user keeps working.

## Arguments

`/jois-code:run-changes [--model <model>] [<name> ...]`, or `status`.

- With no name, list the active changes with `openspec list`, ask which to build and start nothing before the answer. Use AskUserQuestion for up to four changes, else number them and end the turn.
- `--model` sets the model of the change sessions. The default is `opus`, because nobody reviews between changes.
- `status` reads the queue without names, prints "The ready list" and stops. It changes nothing: no worktree, branch, file or session. The fetch only updates remote refs.

## Rules

- You only run the queue. Never implement a task, and never run a stage here, also when there is only one change.
- Never push, open, change or merge a PR, delete a branch, merge, rebase, reset or amend.
- Never change a file or a branch of the user's checkout, except through `change-proposal.mjs remove`. All other work happens in the build worktree.
- Never start a session with a flag that turns permission checks off.
- Build one change at a time. Start no session while another one is working in the build worktree.
- Stop only sessions that this queue started.
- You make exactly three kinds of commit: the proposal commit, the answers commit and the `wip` commit of a blocked change. Stage by explicit path, never with `git add .` or `-A`.
- Run each command as its own call, so that the pre-approved tools match it.

## Reading the queue

`<plan>` is the `jois-story-plan` skill folder that holds `read-change-queue.mjs`, `change-proposal.mjs` and `wait-for-session.mjs`: `~/.claude/skills/jois-story-plan/` or this project's `.claude/skills/jois-story-plan/`. From the folder that holds `openspec`:

1. When `git remote` prints a name, run `git fetch`. The script never fetches.
2. `node <plan>/read-change-queue.mjs <names> --json`. It exits 1 when `errors` is not empty, and still prints the JSON.

| JSON field | Use |
| --- | --- |
| `order` | The run order. It includes blocked changes |
| `changes[]` | `state`, `reason`, `needs`, `branch`, `branchExists`, `onBranch`, `onStart`, `startFrom`, `missingFromBranch`, `copy`, `wip`, `ready` |
| `buildWorktree` | `path`, `exists`, `branch`, `change`, `uncommitted`, `working`, `sessions` |
| `userCheckout` | `uncommitted`, `commitsNotOnDefault`: what the build does not contain |
| `openspecFolder` | The `openspec` folder, from the repo root |
| `readyStack` | The ready branches, lowest first |
| `sharedCapabilities` | For the check message |
| `errors` | `unknown`, `cycle`, `conflict`, `unmet`, `foreign-branch` or `no-default-branch`: show it and stop. For `conflict`, say to add a `Depends on:` line between the named changes |
| `warnings` | A failed `claude agents` call: start no session |

Below, `<build>` is `buildWorktree.path`, and `<work>` is the folder in `<build>` that holds `openspec`.

## Project checks

Stop and name the reason before anything is created when one holds:

1. The session's skill list does not name `jois-code:run-changes` and `jois-code:run`, or the description of `jois-code:run` does not mention `--unattended`: the installed copy is old. Name `Install-Toolkit.ps1`.
2. For `apply`, `verify` or `archive`, that list names neither `openspec-<stage>-change` nor `opsx:<stage>`. A missing verify is turned on with `openspec config profile` and `openspec update`, which you do not run.
3. `<plan>` is not found, so no folder holds `read-change-queue.mjs`: name `Install-Toolkit.ps1`.
4. `git check-ignore -q .trees/slice-queue/x` or `git check-ignore -q .scratch/x` fails: `.trees/` and `.scratch/` must be git-ignored.
5. The script reports an error that stops.
6. A change of `order` whose `onBranch` and `onStart` are both false fails `openspec validate <name> --strict`: show the output. Any other change is validated by its own session.

When `buildWorktree.working` is true, say what is being built (`buildWorktree.change`, else `buildWorktree.branch`) and start nothing. When `buildWorktree.uncommitted` is not empty and `order` does not start with `buildWorktree.change`, stop and name the files.

## The check message

Before you create a branch, a worktree or a session, show one message:

- The order, and each change's branch and starting point.
- The changes that will not start, with the reason.
- Each pair in `sharedCapabilities` with the capabilities, as a likely merge conflict.
- Each change whose `copy.differs` is not empty, with the files: the branch is built, and the user's copy is not used.
- What the build does not contain: `userCheckout.uncommitted` and `userCheckout.commitsNotOnDefault`.
- That an uncommitted proposal copy is removed once it is committed on its branch. The copy of a change whose `onStart` is true stays.
- Every open decision, each with your recommended answer.

These are open decisions:

| Open | Ask |
| --- | --- |
| A blocked change whose `reason` is a question | That question |
| The build worktree lacks a local environment file | Copy it from this checkout? Find them with `git ls-files --others --ignored --exclude-standard -- ":(glob)**/.env*"`, leaving out a line that ends in `/`, which is a worktree. Never read or print their content |

Ask only when something is open, all at once: AskUserQuestion for up to four, else number them and end the turn. Start no change before the answers. When nothing is open, go on without waiting. A change whose decision the user leaves open is not started.

## The build worktree

One worktree, `<build>`, is shared with `/jois-code:run-slices` and kept for the next run. When `exists` is false, run `git worktree add --detach "<build>" <defaultBranch>`. Copy each environment file the user agreed to, to the same path in it.

The queue's own files are in `<build>/.scratch/change-queue/`: `session.txt`, `answers.md` and `<name>.txt`, the reason of a blocked change. Write every answer to `answers.md` before the first start, because the conversation may be compacted or end: one line `<name> | - take-it-away: <question> | <options> | <choice> | answered by the user before the run` per decision, and one line `env | <path> | no` per environment file the user does not want copied. Write `/` for any `|` inside a field. Read the file at the start of a run and before each start. An answer in it is not asked again. Take a change's lines out once the change is ready.

`session.txt` holds `<id> <name>` of the session this queue started last. When the file is there at the start of a run and `buildWorktree.working` is false, that session ended while nobody listened: when its change is not ready and has no text in its reason file, run `node <plan>/wait-for-session.mjs <id>` and write the reason file from it, as "A blocked change" says, before the check message. Then run `claude stop <id>`, empty the file and go on. While it is true, stop no session. Name any other session in `buildWorktree.sessions` to the user.

## Starting a change

Read the queue again before each start. Take the first change of `order` that this run has not tried. Pass over one that needs a change which is neither merged nor ready, and one with an open decision that `answers.md` does not answer. `<folder>` is `<openspecFolder>/changes/<name>`. When `onStart` is true, the new branch holds the change from its first commit: skip steps 2 and 3, so there is no proposal commit and no removal, and the user's copy stays.

1. **Branch.** A resumed change with uncommitted edits is on it already. Otherwise run `git -C "<build>" switch feat/<name>` when `branchExists`, and `git -C "<build>" switch --no-track -c feat/<name> <startFrom>` when not. A refused switch, or a `missingFromBranch` that is not empty (the user must rebase the branch), blocks the change.
2. **Proposal.** When `onBranch` is false, run `node <plan>/change-proposal.mjs copy <name> --to "<work>"`. A failed copy blocks the change. Then run `git -C "<build>" add -- <folder>` and `git -C "<build>" commit -m "docs(openspec): propose <name>" -- <folder>`, before anything else is written there. A failed commit ends the run with its output: the user's copy stays, and the queue stays on that branch.
3. **Copy.** Only when `copy.exists`. After the proposal commit, take its hash from `git -C "<build>" log -1 --format=%H`. A change that was on its branch already may be left by a run that stopped before the removal: take the hash from `git log -1 --format=%H --grep="^docs(openspec): propose <name>$" <defaultBranch>..feat/<name>`, and skip this step when it prints nothing. Then run `node <plan>/change-proposal.mjs remove <name> --commit <hash>`. Say that the copy was removed and that the change is now on `feat/<name>`. Exit 1 is no failure: say that the copy stays and which files the script names. When every file it names is tracked, the user committed the proposal, so say only that the copy stays because it is committed.
4. **Answers.** Add each line of this change in `answers.md`, without the `<name> | ` in front, that `<work>/openspec/changes/<name>/decisions.md` does not hold yet, keeping what is there. Create the file when it is missing. When an answer in it is not committed, run `git -C "<build>" add -- <folder>/decisions.md` and `git -C "<build>" commit -m "docs(openspec): record answers for <name>" -- <folder>/decisions.md`. Name only that file, because a resumed change may hold other uncommitted edits.
5. When `<build>/.scratch/change-queue/<name>.txt` holds text, write it empty. An empty reason file does not block a change.
6. **Start**, from `<work>`, with the PowerShell tool on Windows:

   ```
   Push-Location "<work>"; claude --bg --model <model> --permission-mode auto --strict-mcp-config --name change-queue-<name> "/jois-code:run change <name> --unattended"; Pop-Location
   ```

   Elsewhere use Bash. Git Bash rewrites the leading `/` as a path, so keep the variable:

   ```
   (cd "<work>" && MSYS_NO_PATHCONV=1 claude --bg --model <model> --permission-mode auto --strict-mcp-config --name change-queue-<name> "/jois-code:run change <name> --unattended")
   ```

   It prints `backgrounded · <id> · <name>`. `--strict-mcp-config` keeps a project's MCP server approval from stopping the session.
7. Write `<id> <name>` to `session.txt`. Tell the user the change, the id and `claude attach <id>`.

## Waiting and the end of a change

Run `node <plan>/wait-for-session.mjs <id>` as a background command and end your turn. You are woken when it ends. It prints `outcome` (`waiting`, `ended`, `stopped`, `unknown` or `timeout`), `waitingFor`, `lastLine` and `tail`. On `timeout` (exit 3), run it again. On any other exit than 0, end the queue with its output and leave the session running.

After every other outcome:

1. Keep `lastLine`, `waitingFor` and `tail` from that output, then run `claude stop <id>`. A session that ended keeps its process, and a stopped one has no log left.
2. Read the queue again, and run `git -C "<build>" status --porcelain --untracked-files=all -- . ":(exclude).scratch"`.
3. The change is done when its state is `ready` and that lists nothing. Whether it is ready comes from its branch, never from the log. Otherwise it is blocked. A `ready` one with files left is blocked at `archive`.
4. Go on with "Starting a change".

## A blocked change

Never retry it in this run. The changes that need it, directly or through another, are not started, and the others go on.

1. `<stage>` is the one in the `Blocked at <stage>:` line, `checks` included. Without that line it is `archive` when the change is archived, else `apply` while a task in its `tasks.md` is not ticked, and `verify` otherwise. A change that is blocked before its session starts has the stage `checks`.
2. When the build worktree is on `feat/<name>` and lists uncommitted files, commit them even while checks fail: stage each by explicit path (`git -C "<build>" add -- <path> ...`, without `.scratch/` and without a path already staged as removed or renamed away), then run `git -C "<build>" commit -m "chore(<name>): wip, run stopped at <stage>" -- <path> ...` and name every path of that commit, the old path of a removed or renamed file included.
3. When that commit fails, show the output and end the queue. Stay on `feat/<name>` and say so.
4. Write the reason to `<build>/.scratch/change-queue/<name>.txt`: `lastLine`, or, without one, `Blocked at <stage>:` with the question or error from `tail` and `waitingFor`. Keep a question and its options whole, because the next run asks it.

## When the run ends entirely

No change could continue after one of these, so start no other change:

- The session cannot start. On `Workspace not trusted`, tell the user to run `claude` once in the main checkout and accept the prompt. Never write the trust yourself. Show the output of any other failed start.
- Verify's output has no CRITICAL, WARNING or SUGGESTION labels that can be read.
- Archive asks for a confirmation word: say to reinstall with `Install-Toolkit.ps1` and run `/jois-init:opsx`.
- The usage limit is reached.
- A commit in the build worktree fails: show the output and stay on that branch.

Except after a failed commit, first isolate the current change as "A blocked change" says.

## The end

When no change is left to start, or the queue ends early, run `git -C "<build>" switch --detach` when `<build>` exists, so no `feat/` branch stays checked out there. The exceptions are a failed commit and a session left running. Then read the queue again and print the ready list.

## The ready list

List every change of `changes[]` with its state: merged, ready, blocked, waiting, being built, built elsewhere, needs the user (its decision is still open) or can start, with its `reason`. Show the `wip` commit of a blocked one.

For each ready change show the branch and, from `ready`:

- Its `base` and its `commits`.
- Its `decisions`, which hold the fix rounds and the verify warnings.

Then print one line with `readyStack`, when it is not empty:

```
/jois-git:write-pr stack <branch> <branch> ...
```

## Resuming

Run the command again. Merged and ready changes are passed over, because the state comes from the branches. A blocked or unfinished change goes on from what `feat/<name>` shows, after its question is answered. The change whose uncommitted edits the build worktree holds comes first.
