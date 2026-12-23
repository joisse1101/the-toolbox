# Design

## Context

`toolkit/commands/jois-code/run.md` is a prompt file whose changes form takes several OpenSpec changes to one branch each. It is marked `disable-model-invocation: true`, so only the user can start it, and it asks one question about the run order. See proposal.md - Why.

## Goals / Non-Goals

**Goals:** one command from an agreed plan to committed branches, at most one stop for questions, and reuse of the changes form as it is.

**Non-Goals:** a critic agent, a benchmark case, running changes in parallel, opening PRs, slices of a story backlog, and saving the plan to its own file.

## Decisions

### A separate command file
A fourth form inside `run.md` would avoid letting Claude start the run. It was rejected because `run.md` is already over 400 lines and proposing is a different job from running.

### Claude may start run
The alternatives were to copy the changes form into the new command, which would give two copies to keep equal, and to read `run.md` from its installed folder, which lies outside the project and can be blocked by the user's settings. `apply` and `archive` already use this pattern: no flag, and a description that says when to start them.

### The openspec command-line tool, not the propose skill
The command runs `openspec new change`, `openspec status` and `openspec instructions` itself. The propose skill ends by telling the session to stop and wait for the user, which contradicts the hand-off. It also writes all artifacts of one change at once, and it is named differently in OpenSpec 1 and 2. The command-line tool still supplies the templates and the project's rules. The cost is that the artifact loop is written in two places.

### Proposals first
The plan exists only in the conversation, which a long session may summarise. Writing every `proposal.md` first puts the split, the scope of each change and the dependencies on disk early. A plan file was rejected because it is a new kind of file that nothing else reads. An interrupted run is resumed by running the command again, which lists the existing folders in its check message.

### `--approved` as the signal
The run must know that the order was already shown. A word such as `approved` could be a change name, and a token that starts with `--` cannot.

### Stack changes that share a capability
The run's order question warns about independent changes that edit the same spec. Nobody reads that warning here, so the command turns it into a `Depends on:` line. The cost is that the two PRs must merge in order.

### Leave out a change that fails the check
The changes form stops the whole run when any named change fails the strict check. The command therefore filters before it starts the run. Deleting the failed folder was rejected, because the user may fix it and run it later, and the run never commits another change's folder.

### Permissions
The front matter of the new command pre-approves `Skill`, `Read`, `Glob`, `Grep`, `AskUserQuestion`, `Write` and `Edit` under `openspec/changes/` only, the `openspec` subcommands `new change`, `status`, `instructions`, `validate` and `list`, and the read-only git commands `status`, `branch --show-current`, `branch --list` (to find a `feat/<name>` branch that is already there) and `worktree list`.

## Risks / Trade-offs

- [Claude starts a run nobody asked for] → the description limits when to start it, the run still asks the order question without `--approved`, and it cannot push.
- [A run started through the Skill tool does not get `run.md`'s pre-approved tools and stops at a permission prompt] → unverified; the live test checks it.
- [A later change's specs are written before the earlier change is built] → they are written in run order against the earlier deltas, and verify and archive report a mismatch, which blocks that change only.
- [A wrong default is built on] → every default is a bullet in `decisions.md`, which the run summary prints before any PR is opened.

## Migration Plan

Install both commands together with `Install-Toolkit.ps1 -Command jois-code`. Rolling back means reinstalling the earlier copy of `run.md` and removing `take-it-away.md`.
