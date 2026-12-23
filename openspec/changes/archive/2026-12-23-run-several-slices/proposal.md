# Proposal

Depends on: write-pr-stack

## Why

Slices are now planned faster than they are built. `/jois-code:run slice` takes one slice at a time and ends by asking for a push word, so the user has to stay close by to start the next one.

## What Changes

- New form `/jois-code:take-it-away slices [<backlog> | <backlog>/<slice> ...]`. It lines up planned slices and builds each to a committed, archived branch while the user does other work. It hands over to a new command, `/jois-code:run-slices`.
- The order, the starting point of each branch and every open decision are shown once. It asks only when something is open, and then goes on alone.
- Slices are built one after another in one shared build worktree. Each slice gets a fresh Claude session.
- A slice starts from the branch of the slice it needs, or from the default branch when that slice is merged.
- A blocked slice keeps its work in a `wip` commit on its own branch. Slices that need it wait, and the others go on.
- Before each start the command looks again for newly planned slices.
- It ends with a ready list and the line that opens all the PRs, `/jois-git:write-pr stack <branches>`. `/jois-code:take-it-away slices status` prints the list at any time.
- Slices get a `Depends on:` line, written by `jois-story-plan`. Slices planned before this change need no redraw: Claude proposes their order from the Preconditions section, and the user confirms it.
- `/jois-code:run slice <backlog>/<slice> --no-pr` ends when the slice is archived and committed, and asks nothing.
- The subagent rule and the commit rule each get one exception, for the slice sessions and for the `wip` commit of a blocked slice.

Nothing is pushed and no PR is opened by any of this.

## Capabilities

### New Capabilities

- `code-slice-queue`: building several planned slices in order without the user, and reporting which are ready for review.

### Modified Capabilities

- `code-slice-run`: a form that ends before the PR stage and turns questions into stops.
- `code-take-it-away`: the word `slices` hands over to the slice queue.
- `code-archive`: a `TBC` decision that the user answered before the run no longer stops archive.
- `plan-stories-skill`: plan writes the slices that a slice needs.
- `diagram-writer`: the `Depends on:` line is checked before a slice is written.
- `toolkit-subagent-model`: slice sessions keep their skills and may use another model than Sonnet.
- `toolkit-coding-standards`: the `wip` commit is also allowed for a blocked slice.
- `toolkit-skills`: `jois-code:run-slices` joins the commands that may omit `disable-model-invocation`.

## Impact

- `toolkit/commands/jois-code/`: `run-slices.md` (new), `take-it-away.md`, `run.md`, `archive.md`.
- `toolkit/skills/jois-story-plan/`: `read-slice-queue.mjs` and `wait-for-session.mjs` (new), `write-diagram.mjs`, `diagrams/checks.js`, `SKILL.md`, `references/diagram-conventions.md`.
- `toolkit/rules/`: `jois-env-subagents.md`, `jois-git-commit-hygiene.md`.
- `toolkit/check_toolkit.py` and tests under `toolkit/tests/`.
- A project must track its slices in git, because a second worktree does not hold ignored files.
- The commands, the plan skill and both rules must be reinstalled together.
- Unattended sessions use tokens while nobody watches. A blocked slice is not retried within a run, which limits the cost of a failure.

Wiki pages:

- modified wiki/user-guide/Story-To-Code.md
- modified wiki/user-guide/toolkit/Task-Recipes.md
- modified wiki/user-guide/toolkit/Toolkit-Guide.md
- modified wiki/user-guide/viewer/Story-Skills.md
- modified wiki/contributing/toolkit/Command-Details.md
