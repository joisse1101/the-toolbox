# Proposal

Depends on: none

## Why

`/jois-code:take-it-away` builds each slice in its own fresh Claude session, but it builds OpenSpec changes in the session it was typed in. The instructions, reports and reviews of every change fill that one conversation, and the run occupies the user's checkout until it ends. Issue #238 asks for one rule for both: `run` builds one item here, and `take-it-away` gives each item its own session.

## What Changes

- New form `/jois-code:take-it-away changes [<name> ...]`, which builds changes that are already proposed, each in its own new session. Without names it asks which ones. `changes status` prints the ready list and changes nothing.
- Plain `/jois-code:take-it-away` still writes the proposals in the user's session, then builds them the same way, also when there is only one. When the conversation planned slices or changes that already exist, it builds those and writes no new proposal.
- Both hand over to a new command, `/jois-code:run-changes`. It builds one change at a time in the build worktree that the slice queue already uses, so the user can keep working.
- `/jois-code:run change <name> --unattended` is a new form for those sessions. It asks nothing and ends with `Ready: <name>` or `Blocked at <stage>: <reason or question>`.
- A proposal that is not committed is copied to the build worktree and committed on `feat/<name>`. The user's uncommitted copy is then removed, but only when every file is the same as the committed one. A copy that was edited since is kept and named.
- The user's uncommitted code no longer stops `take-it-away`. It is named as not part of the build.
- **BREAKING**: `/jois-code:run changes` is removed. Typed, it names `/jois-code:take-it-away changes` and starts nothing.

Nothing is pushed and no PR is opened by any of this.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `code-multi-change-run`: several changes are built in a session each, in the build worktree, instead of in the user's session and checkout.
- `code-take-it-away`: the word `changes`, existing plans, the hand-over to the new command and the looser check of the working tree.
- `code-change-run`: an unattended form.
- `code-slice-run`: the word `changes` names the new command.
- `toolkit-skills`: `jois-code:run-changes` joins the commands that may omit `disable-model-invocation`.
- `toolkit-coding-standards`: the `wip` commit exception names the new command.
- `toolkit-subagent-model`: the exception for slice sessions also covers change sessions.

## Impact

- `toolkit/commands/jois-code/`: `run-changes.md` (new), `take-it-away.md`, `run.md`.
- `toolkit/skills/jois-story-plan/`: `read-change-queue.mjs` and `change-proposal.mjs` (new), and the git reading of `read-slice-queue.mjs` moved to a file both queues share. A project without a story backlog also needs this skill installed for `take-it-away`.
- `toolkit/rules/`: `jois-env-subagents.md`, `jois-git-commit-hygiene.md`.
- `toolkit/check_toolkit.py` and tests under `toolkit/tests/`.
- The commands, the plan skill and both rules must be reinstalled together.
- A change starts from the default branch of the remote, so commits that exist only on the user's current branch are not in it.
- Sessions use tokens while nobody watches. A blocked change is not retried within a run.

Wiki pages:

- modified wiki/contributing/Workflow.md
- modified wiki/contributing/toolkit/Command-Details.md
- modified wiki/user-guide/Story-To-Code.md
- modified wiki/user-guide/toolkit/Task-Recipes.md
- modified wiki/user-guide/toolkit/Toolkit-Guide.md
