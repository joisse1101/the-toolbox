# Proposal

Depends on: figcraft-connect-and-convert

## Why

The design skills draw on a claude.ai canvas, which is limited to 512 files. Once existing canvases can be converted, the skills need to draw and review in the FigCraft file instead, or the converted designs would go stale at the first new screen.

## What Changes

- **BREAKING** `jois-design` and `jois-story-design` draw in a FigCraft file in the user's designs folder and no longer on a claude.ai canvas. A project that still has only a claude.ai canvas is told to convert it first.
- **BREAKING** `designs.json` records the path of the FigCraft file in place of claude.ai links. The design system lives in the same file, as variables and components.
- The `ui-designer` agent creates and edits frames through the FigCraft MCP tools and saves the file. The `artboard-reviewer` agents read frames from the saved file and can now look at a rendered picture of each one.
- The user checkpoint opens the file in the FigCraft app. The user corrects by chat, by a FigCraft comment or by editing the file.
- The undo point of a run is a copy of the file from before the run, because a file on disk has no canvas version.
- The names of screens, the cover page, one page per flow and both screen sizes stay as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `figcraft-connection`: a project's own designs folder can be found.
- `design-loop`: the loop draws, checks and reviews in a FigCraft file, with a file copy as the undo point and rendered pictures for the reviewers.
- `design-skill`: `designs.json` and the first-run questions name a FigCraft file.
- `story-design-skill`: the shared pages canvas of a backlog is a FigCraft file, and old claude.ai links lead to the converter.
- `ui-designer-agent`: the agent works through the FigCraft tools.

## Impact

- `toolkit/skills/jois-design/`, `toolkit/skills/jois-story-design/`, `toolkit/agents/ui-designer.md`, `toolkit/agents/artboard-reviewer.md`.
- The shared sources behind the skill copies: `viewer/shared/guidelines/design-loop.md`, `viewer/shared/guidelines/design-conventions.md`, `viewer/shared/skill-support/design-pointer.ts` and `design-index.ts`, with their tests.
- Planning and building still read claude.ai exports until the next change, so the two changes merge together.

Wiki pages:

- modified wiki/user-guide/Story-To-Code.md
- modified wiki/user-guide/toolkit/FigCraft.md
- modified wiki/user-guide/toolkit/Task-Recipes.md
- modified wiki/user-guide/toolkit/Toolkit-Guide.md
- modified wiki/user-guide/viewer/Story-Skills.md
- modified wiki/contributing/toolkit/Command-Details.md
- modified wiki/contributing/viewer/architecture/Story-Skills-Internals.md
