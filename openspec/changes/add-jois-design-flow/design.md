# Design

## Context

See proposal.md for the motivation. Three facts about the repo shape the approach:

- Shared code and shared guidelines live under `viewer/shared/` and are copied into each skill by `viewer/scripts/sync-skill-logic.ts`. `design-conventions.md` (the canvas and naming rules) already reaches `jois-story-design` and `jois-story-plan` this way, so an installed skill runs with nothing from `viewer/`.
- `jois-story-design/write-design-pointer.mjs` writes `<backlog>/designs.json` and finds the backlog through the `.plans` data folder. Its format is `{ designSystem, canvases, pages, designs }`.
- Agents in `toolkit/agents/` already use the `Artifact` tool (`ui-reviewer`, `task-applier`, `code-validator`), load a skill through `skills:` in their frontmatter, and carry a `PreToolUse` hook on `Bash` against git, `gh` and forced deletes. `check_toolkit.py` fails when an agent's `model:` differs from its row in `toolkit/benchmark/model-choices.md`.

## Goals / Non-Goals

**Goals:**

- One description of the loop that both design skills follow word for word.
- A guard that keeps `designs.json` out of git, enforced in code and not only in a prompt.
- Tests that run with no network and no real canvas, plus a simulation that checks the agents' behaviour end to end.

**Non-Goals:**

- No change to `/jois-git:write-issue`, `jois-story-plan` or the viewer app. The report fits what `write-issue` already reads from the conversation.
- No rendering of artboards. The Design type forbids rendering a canvas unless the user asks, so reviews stay markup-only.
- No change to the backlog `designs.json` format or to the `.gitignore` block that `print-gitignore.mjs` prints.

## Decisions

### The loop is a shared guideline file, not a skill the story skill loads

The loop lives in `viewer/shared/guidelines/design-loop.md`, and the sync script copies it into `references/` of both skills next to `design-conventions.md`. Each `SKILL.md` keeps only its own front part (`jois-design`: the request and the root pointer; `jois-story-design`: scope, stories, index) and then says "run the loop in `references/design-loop.md`".

The alternative was for `jois-story-design` to load `jois-design` with the Skill tool. That would pull a second skill's whole text, including its OpenSpec-only parts, into the session, and the story skill's index steps would have to interleave with another skill's steps. The guideline file keeps one source and has the sync test to catch drift.

### Two agents: one writer, one reviewer type with a lens

`ui-designer` draws and is the only agent that publishes. `artboard-reviewer` takes a lens (`visual` or `ux`) in its brief, so one file covers both reviewers of a round. Neither `ui-reviewer` nor `jois-worker` fits: `ui-reviewer` drives a running app with Bash and playwright, and `jois-worker` has edit tools but no `Artifact`.

`artboard-reviewer` has no `Bash`, `Edit` or `Write`, so its only way to change anything is the `Artifact` tool. That tool cannot be limited to reads by frontmatter, so the agent file states it never publishes, and the simulation checks that the canvas version does not move during a review.

Both agents run on `sonnet`, with "baseline, not yet measured" rows in `model-choices.md`, as the subagent rule requires.

### The designer is resumed, not restarted

The main session keeps the designer's agent ID and sends each round's findings with `SendMessage`, so the agent reads the design system and the canvas once per run. When it cannot be resumed (it hit its turn limit, or the session was compacted), the main session starts a new `ui-designer` with the full brief and says so in the report. Reviewers are started fresh each round, so each round looks without the last round's conclusions.

```
 main session                 ui-designer            artboard-reviewer x2
 brief  -------------------->  read DS + canvas
                               draw in place
        <--------------------  summary (no HTML)
 round 1..3:
   start visual + ux  ------------------------------>  read artboards
        <-----------------------------------------    findings
   any design problem?  no -> stop
   send findings ----------->  fix in place
        <--------------------  summary
 pending deletions? ask once
   yes --------------------->  delete, fix Main links
 story flow: write index from summary
 change list + next step
```

### The summary carries the index data

The story skill needs criterion-to-artboard pairs for `design-index.csv` without reading artboards. The designer's brief lists each criterion with a short key (story ID plus `AC<n>`), and its summary returns the stems and the kind per key. The main session writes the index from that through the existing writer, after the deletion answer, so no row names a deleted artboard.

### The .gitignore guard is shared code with two entry points

`viewer/shared/skill-support/git-ignore-guard.ts` exposes the check (ignored, not ignored, tracked, not a repo) and the append. Both skills get a copy from the sync script:

- `ensure-ignored.mjs <file>` runs the check and appends the exact line (`/designs.json` or `/.plans/<backlog>/designs.json`) when needed. It creates `.gitignore` when it is missing, keeps the file's line ending, and exits with a distinct code for a tracked file. The skill runs it before its first pointer write.
- Both pointer writers call the same check and refuse a target that git does not ignore. This covers a write the skill forgot to guard, and closes the gap that the sensitive-info write hook sees only the Write and Edit tools, not a `node` script.

The alternative of editing `.gitignore` with the Edit tool would leave the guard untestable and would depend on the model remembering to do it.

### jois-design has its own pointer writer for the root file

`jois-design/write-design-pointer.mjs` writes `./designs.json` at the project root and accepts only the `designSystem` and `canvas` forms. It reuses the request checks of the story writer, moved into shared code (`skill-support/design-pointer.ts`), so the two writers accept the same shapes. The cross-backlog name check stays in the story writer, because a root file has no data folder.

### Deletions and the canvas version

The designer records the canvas version it saw before its first publish and returns it in every summary. The final report prints it as the undo point. Deletions are the only canvas change the run asks about. On "No, keep them" the artboards stay, and the report lists them as unused so a later run can offer them again.

### How it is tested

Offline tests, run by the final test task:

- Python tests in `toolkit/tests/` for both agent files (frontmatter, tools, hook messages, model row) and for both `SKILL.md` files (they point to `references/design-loop.md`, the story skill no longer holds "Publish this design?" or the 2-round limit).
- Node tests in `toolkit/tests/story/` for `ensure-ignored.mjs` and both pointer writers, on throwaway git repos under the test's temp folder: line missing, line present, tracked file, no repo, CRLF `.gitignore`.
- The sync test, extended to the new guideline and support files.

Simulations, after the offline tests pass:

1. A dry run per agent, on saved mock artboards under `.scratch/`: the reviewer gets a mock canvas with known problems (an off-system colour, a broken link, a `-v2` artboard) and must report each, and the designer gets findings and must return a summary with no HTML.
2. A live run of each skill, in the sample mock repo for `jois-story-design` (`toolkit/sample/story-to-code/`, as CLAUDE.md describes) and in a throwaway repo under `.scratch/` for `jois-design`. A live run publishes to a real claude.ai canvas, so it runs only after the user says so in that session, on a throwaway canvas and design system, and never on the user's own canvases.

## Risks / Trade-offs

- [The Artifact tool cannot be made read-only for reviewers] → The agent file forbids publishing, the main session compares the canvas version before and after each round, and a change in version during a review is reported as an error.
- [A resumed designer may run out of turns over 3 rounds] → A generous turn limit in the agent file, and a fresh agent with the full brief as the fallback.
- [No publish question means a wrong design lands on the canvas] → The undo point in the report and the canvas's version history. Nothing is deleted without a yes.
- [Up to 9 agent runs per design] → Rounds stop early on a clean round, and every agent runs on Sonnet.
- [A stale designer summary could put wrong stems in the index] → The writer refuses stems that break the naming rules, and the index checker runs in every round, so a stem with no artboard shows up as a finding.

## Migration Plan

The installer copies the new skill and agents like the others. The global `~/.claude` copies change only after a reinstall that the user approves. A backlog `designs.json` needs no change. A repo whose `.gitignore` does not yet ignore it gets the line on the next design run. Rollback is reverting the change and reinstalling.
