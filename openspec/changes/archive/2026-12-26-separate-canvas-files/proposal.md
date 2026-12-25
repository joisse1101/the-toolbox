# Proposal

Depends on: refetch-canvas-files

## Why

The design copies of a slice share one `designs/` folder. When the slice uses two canvases, both write their design system stylesheet to `design-system.css` and a canvas file such as `app/tokens.css` to `design-system.app-tokens.css`. The second canvas overwrites the first, so the first canvas's screens show the wrong styles. Plan reports this today and does not prevent it.

## What Changes

- The bundle script takes an optional canvas name and puts it into the name of the stylesheet and of every canvas file it copies, such as `design-system.habits-pages.app-tokens.css`.
- `jois-story-plan` passes the name when the `Design` lines of a slice name more than one canvas. With one canvas, the file names stay as they are.
- The reader agent and plan keep the design system stylesheet of each canvas under its own name while they work.
- Copies saved in existing slices stay as they are until the slice is redrawn.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `plan-stories-skill`: the files of two canvases in one slice get separate names.

## Impact

- `toolkit/skills/jois-story-plan/bundle-artboard.mjs`, `SKILL.md` and `references/reading-sources.md`, with `toolkit/tests/story/bundle-artboard.test.mjs` and `plan-skill.test.mjs`.
- `toolkit/agents/slice-reader.md` and `toolkit/tests/test_plan_agents.py`.
- `write-diagram.mjs` needs no change: it already keeps every `design-system.*` file.
- The installed copies under `~/.claude` change only when the user reinstalls them.

Wiki pages:

- modified wiki/user-guide/viewer/Story-Skills.md
- modified wiki/user-guide/Story-To-Code.md
