# Proposal

Depends on: figcraft-design-skills

## Why

Planning, issues, building and review read screens from a zip that the user exports from claude.ai by hand. With the designs in a FigCraft file on disk, those steps can take the screens they need directly, and the user no longer has to export anything.

## What Changes

- A new script takes the named screens out of the FigCraft file into a slice's or issue's design folder. For each screen it writes a picture, the HTML and CSS that FigCraft gives for it, and its structure with texts, tokens and components.
- `jois-story-plan` and `/jois-git:write-issue` call that script and no longer ask the user for a zip.
- The agents that plan, build, validate and review a page read the new design folder. The page review compares the built page with the frame.
- A design folder made earlier from a claude.ai export is still read, so a slice that is already planned can be built.
- **BREAKING** New plans and issues no longer accept a claude.ai export. The export reader stays only for the converter and for older design folders.
- The sample's flow is run live from design to a built page in the mock repo, and its saved stages are recorded again.

## Capabilities

### New Capabilities

- `figcraft-screen-pack`: taking named screens out of a FigCraft file into a folder that agents can build from without FigCraft.

### Modified Capabilities

- `canvas-export`: the export script no longer tracks whether an export is current, because only the converter reads exports.
- `plan-stories-skill`: planning packs screens from the FigCraft file and asks for no export.
- `plan-agents`: the reading agent takes screens from the new design folder.
- `slice-tasks`: a design link also maps to a screen packed from FigCraft.
- `toolkit-write-issue`: an issue's design zip is made from the FigCraft file.
- `ui-reviewer-agent`: the reviewer compares the built page with the packed picture as well.
- `story-to-code-sample`: the saved stages hold a FigCraft design.

## Impact

- `toolkit/skills/jois-story-plan/`, `toolkit/commands/jois-git/write-issue.md`, `toolkit/commands/jois-code/apply.md` and `validate.md`.
- `toolkit/agents/slice-reader.md`, `task-applier.md`, `code-validator.md` and `ui-reviewer.md`.
- `toolkit/sample/story-to-code/stages/`. The live run uses the user's Claude usage, which the user approved.
- `toolkit/benchmark/cases/` and its tests, because the held-out tests, the seeded defect and the expected verdicts name the functions and tasks of the saved slice.
- The installed copies under `~/.claude` change only when the user reinstalls the toolkit.

Wiki pages:

- modified wiki/user-guide/Story-To-Code.md
- modified wiki/user-guide/toolkit/FigCraft.md
- modified wiki/user-guide/toolkit/Task-Recipes.md
- modified wiki/user-guide/viewer/Story-Skills.md
- modified wiki/user-guide/toolkit/Toolkit-Guide.md
- modified wiki/contributing/toolkit/Benchmark.md
- modified wiki/contributing/toolkit/Command-Details.md
- modified wiki/contributing/toolkit/Task-Agent.md
- modified wiki/contributing/viewer/architecture/Data-Folder.md
- modified wiki/contributing/viewer/architecture/Story-Skills-Internals.md
