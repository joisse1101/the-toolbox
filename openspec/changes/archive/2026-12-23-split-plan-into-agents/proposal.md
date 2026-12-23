# Proposal

## Why

Running `jois-story-design` and then `jois-story-plan` fills the main session until it compacts, and details the user settled are lost. In five measured sessions, plan started at 261k to 332k tokens when it followed design, and compaction came at about 367k to 390k. A plan-only session still grew from 100k to 241k before it drafted anything, because the main session itself reads the rules, older slices, code and artboards, then drafts, prints and sends the whole document.

## What Changes

- Plan hands its heavy work to three new agents (helpers with their own context). `slice-reader` reads the sources, `slice-drafter` writes and checks the draft, and `slice-verifier` checks the written slice. The main session keeps every question, the yes/no, the write, the freeze and the commit.
- The agents pass their work through files under `.scratch/plan/<backlog>/<scope>/` and return short reports.
- **BREAKING** (for the user's review step): plan no longer prints the complete document and `tasks.md` in chat. It gives the paths of the draft files to open, with a short summary, the decisions and what is left out.
- Design and plan save each decision the user makes to a notes file in the same turn, so a compaction or a new session does not lose it.
- Design ends with a handoff: the exact plan command, to run in a new session.
- The slice writer can take a draft from a folder, and the slice reader can compare a stored slice with a draft without printing either.
- **BREAKING** (for an install that copies only the skill): plan stops with the install command when one of the three agents is missing.

Not in this change: trimming the design loop (how comments are read, how long agent reports are). That is a separate change.

## Capabilities

### New Capabilities
- `plan-agents`: the three agents plan dispatches, what each may read, write and return, and their limits.

### Modified Capabilities
- `plan-stories-skill`: review by opening the draft files instead of reading them in chat, delegation to the agents, decision notes, and a verify stage that runs in an agent.
- `story-design-skill`: decision notes, and a closing handoff with the exact plan command for a new session.

## Impact

- `toolkit/skills/jois-story-plan/`: `SKILL.md`, two new reference files, `write-diagram.mjs`, `read-diagrams.mjs`
- `toolkit/skills/jois-story-design/SKILL.md`
- `toolkit/agents/`: `slice-reader.md`, `slice-drafter.md`, `slice-verifier.md`, with their rows in `toolkit/benchmark/model-choices.md`
- Tests in `toolkit/tests/story/` and `toolkit/tests/`
- The format of a slice, its checks and the stages after plan do not change.
- The user's global copy changes only when they reinstall the toolkit.

### Wiki pages

- modified `wiki/user-guide/Story-To-Code.md`
- modified `wiki/user-guide/viewer/Story-Skills.md`
- modified `wiki/user-guide/toolkit/Toolkit-Guide.md`
- modified `wiki/contributing/viewer/architecture/Story-Skills-Internals.md`
