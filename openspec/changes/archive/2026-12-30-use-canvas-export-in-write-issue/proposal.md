# Proposal

Depends on: use-canvas-export-in-plan

## Why

`/jois-git:write-issue` rebuilds the design screens with `bundle-artboard.mjs` and asks for a canvas export only when that fails. The rebuilt screens can lose their lists and values without a stop, and the check then flags harmless links in a good export. Planning uses the export from the start, so issues should do the same, and the rebuilding script can go.

## What Changes

- `/jois-git:write-issue` asks for the canvas export when an issue has a design, and reuses one whose screens have not changed.
- It packs and checks the named screens with the canvas export script, and zips the result with its folders kept.
- A problem in a screen is shown with a choice: export again or continue. A screen with a claude.ai link stops the draft.
- The issue tells the reader to open the screens through a local web server.
- The canvas export script can write the zip itself, because the zip command of Windows PowerShell 5.1 writes paths that other systems misread.
- **BREAKING**: `bundle-artboard.mjs`, its tests and its fixtures are removed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `toolkit-write-issue`: the design files of an issue come from the canvas export.
- `plan-stories-skill`: the requirements of the bundle script are removed.
- `canvas-export`: the script can zip a pack.

## Impact

- `toolkit/commands/jois-git/write-issue.md` and `toolkit/tests/test_write_issue_command.py`.
- `toolkit/skills/jois-story-plan/canvas-export.mjs` and its tests.
- Removed: `toolkit/skills/jois-story-plan/bundle-artboard.mjs`, `toolkit/tests/story/bundle-artboard.test.mjs` and the fixtures only they use.
- `toolkit/agents/ui-reviewer.md`: the design zip of an issue holds folders.
- The installed copies under `~/.claude` change only when the user reinstalls the plan skill and the `jois-git` commands together, because the new command needs the new script.

Wiki pages:

- modified wiki/contributing/toolkit/Command-Details.md
- modified wiki/user-guide/toolkit/Toolkit-Guide.md
- modified wiki/user-guide/toolkit/Task-Recipes.md
