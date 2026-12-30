# Proposal

Depends on: none

## Why

The toolkit rebuilds each design screen with its own script, `bundle-artboard.mjs`, because a saved screen needs files that only claude.ai serves. The rebuilt screens lose every live component (such as a navigation bar), and every value or list that the screen's own script supplies. The export that claude.ai offers in Share > Export > Entire project carries the canvas's own runtime, and a real one was tested on 2026-12-25: all 11 screens opened outside claude.ai with their content filled in.

## What Changes

- A new script in `jois-story-plan` takes a canvas export zip and a list of screens. It writes those screens, the files they load and the runtime into one folder, unchanged.
- The script refuses a screen that holds a claude.ai link, so that no private link reaches git or an issue.
- The script opens each packed screen in a browser through a local web server with outside addresses blocked. It reports unfilled values, components that did not draw, script errors and missing files.
- The script records the fingerprints of the canvas's files, and says later whether the screens a run needs have changed since the export.
- The findings on the real export are written into the wiki, which still says that no export was ever seen.

Nothing uses the script yet. The next two changes connect it to planning and to issues.

## Capabilities

### New Capabilities

- `canvas-export`: turning a claude.ai canvas export into a checked folder of screens that open without claude.ai.

### Modified Capabilities

None.

## Impact

- New `toolkit/skills/jois-story-plan/canvas-export.mjs` and its helper modules, with tests and made-up fixtures under `toolkit/tests/story/`.
- The browser check uses `playwright-cli`, which the validate and review agents already use. No package is added.
- The installed copy under `~/.claude` changes only when the user reinstalls the skill.

Wiki pages:

- modified wiki/contributing/toolkit/Command-Details.md
