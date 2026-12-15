# Proposal

## Why

Starting a design in a repo with no story backlog means telling Claude each time to pull up the design system and the pages canvas, because only `jois-story-design` remembers them, and only inside a backlog. Redesigns also drift: Claude adds new artboards labelled superseded next to the old ones instead of changing the original, so the canvas stops being one source of truth. Finally, the main session reads every artboard itself while it draws and reviews, which fills its context, and its review stops after 2 rounds.

## What Changes

- Add a skill `jois-design` for repos that do not use the story-to-code flow. It remembers the design system and the pages canvas in a git-ignored `designs.json` at the project root, and runs the shared design loop on a brief taken from the conversation.
- Add a shared design loop, used by both `jois-design` and `jois-story-design`:
  - A new `ui-designer` agent draws on the canvas. It is the only writer, so the main session never reads artboards and works only from the agent's summaries.
  - Artboards are edited in place. An artboard keeps its file name across redesigns, and no `-v2` or superseded copy is ever added.
  - The designer draws right away, with no publish question. Deletions are held back as pending and asked about once, at the end of the run.
  - Up to 3 review rounds follow the first draw, stopping early when a round is clean. Each round runs two read-only reviewer agents side by side, one for the visual lens and one for the UX lens, and the designer applies their findings in place.
  - The run ends with a numbered change list, one entry per artboard, and names the canvas version from before the run as the undo point.
- Before the first write to a `designs.json`, the skill checks that git ignores the file and adds the line to `.gitignore` itself when it does not. The pointer writer refuses to write a file git does not ignore, and a file git already tracks stops the run.
- **BREAKING** (behaviour of an existing skill): `jois-story-design` no longer asks "Publish this design?" before it draws. It keeps its story work (scope, accepted stories, lexicon, story index) and hands the shared loop a brief that carries the stories and their criteria. Its own 2-round review in the main session is replaced by the shared loop. It also adds the `designs.json` line to `.gitignore` itself, instead of asking the user to paste a block.

## Capabilities

### New Capabilities

- `design-skill`: the `jois-design` skill. Its input, the root `designs.json` and how it finds the design system and pages canvas once, the `.gitignore` guard, and the hand-off to `/jois-git:write-issue`.
- `design-loop`: the shared draw-review-report loop both design skills run. One writer, edit in place, no publish gate, deletions asked once, up to 3 review rounds split by lens with a read-only `artboard-reviewer` agent, and the final change list.
- `ui-designer-agent`: the `ui-designer` agent file, its model, tools, guard hooks, brief, plan of work and summary format.

### Modified Capabilities

- `story-design-skill`: the publish question is removed, the main-session review and its 2-round limit are replaced by the shared loop, and the skill adds `designs.json` to `.gitignore` itself before its first write.

## Impact

- New files: `toolkit/skills/jois-design/` (`SKILL.md`, a pointer writer for the root `designs.json`, the shared loop reference), `toolkit/agents/ui-designer.md`, `toolkit/agents/artboard-reviewer.md` (the read-only reviewer, one per lens), and their tests under `toolkit/tests/`.
- Changed files: `toolkit/skills/jois-story-design/SKILL.md` and its `write-design-pointer.mjs`, `viewer/scripts/sync-skill-logic.ts` (to copy the shared loop reference and the gitignore guard into both skills), `toolkit/benchmark/model-choices.md` (rows for `ui-designer` and `artboard-reviewer`), and the tests that hold the old publish question and 2-round review.
- Shared logic: a new `.gitignore` guard under `viewer/shared/skill-support/`, copied into both skills by the sync script.
- The installer copies the new skill and agent like the others. Reaching the global `~/.claude` copies needs a reinstall that the user approves.
- No change to the viewer app, to `/jois-git:write-issue` or to `jois-story-plan`.

Wiki pages:
- modified wiki/toolkit/Toolkit-Guide.md
- modified wiki/Story-To-Code.md
- modified wiki/viewer/Story-Skills.md
- modified wiki/toolkit/Task-Recipes.md
