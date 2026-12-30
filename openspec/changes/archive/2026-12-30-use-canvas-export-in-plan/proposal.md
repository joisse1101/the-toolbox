# Proposal

Depends on: pack-canvas-export

## Why

`jois-story-plan` is meant to commit a slice's plan and its design screens together. Its rule never commits a flagged copy, and a copy is flagged when the canvas loads a component script. On a canvas with live components that is every screen, so the plan was committed without its designs and the user had to ask for them. The copies were also incomplete, so a build from them would miss parts of the design.

## What Changes

- Plan asks for the canvas export (Share > Export > Entire project) at the start, gives the canvas link and the `.scratch/` folder to save it in, and waits.
- Plan asks for a new export only when the screens it needs have changed since the last one.
- Plan packs and checks the slice's screens before the agents read them, so reading, planning, building and validating all use the same files.
- Before the yes, plan names the screens it will commit, any problem the check found, and any screen that will have no copy.
- **BREAKING**: a slice's `designs/` folder holds one folder per canvas with the exported `<stem>.dc.html` files, their shared files and a record of the check. Older copies are still read.
- A copy with a problem is committed with the problem recorded beside it. A screen with a claude.ai link is never committed.
- The printed `.gitignore` block no longer ignores `.dc.html` files in `designs/`. An older block keeps working, because its line does not reach the folder of a canvas.
- When the user has no export to give, planning goes on without copies, and says so.
- The task, validation and review agents read the new copies and the recorded problems.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `plan-stories-skill`: plan saves and commits design copies from the canvas export instead of bundling them.
- `plan-agents`: the reader reads the packed screens, and downloads a screen only when there is no pack.
- `plans-file-lifecycle`: the `.gitignore` block lets `.dc.html` copies into git.
- `slice-tasks`: a design link maps to a copy in its canvas's folder.
- `canvas-export`: the agents that build or check from a pack read its record.

## Impact

- `toolkit/skills/jois-story-plan/`: `SKILL.md`, `references/reading-sources.md`, `read-diagrams.mjs`, `write-diagram.mjs`, `remove-working-files.mjs`.
- `viewer/shared/skill-support/plans-files.ts`, `viewer/shared/guidelines/plans-files.md`, `design-conventions.md` and `reading-sources.md`, with the generated skill copies.
- `toolkit/agents/`: `slice-reader.md`, `task-applier.md`, `code-validator.md`, `ui-reviewer.md`.
- `toolkit/commands/jois-code/validate.md` and `apply.md`.
- A project with the older `.gitignore` block needs no change. When another line of a project ignores the screens, plan prints it.
- `bundle-artboard.mjs` stays until the next change, because `/jois-git:write-issue` still uses it.

Wiki pages:

- modified wiki/user-guide/Story-To-Code.md
- modified wiki/user-guide/viewer/Story-Skills.md
- modified wiki/contributing/toolkit/Task-Agent.md
- modified wiki/contributing/toolkit/Command-Details.md
- modified wiki/contributing/viewer/architecture/Data-Folder.md
