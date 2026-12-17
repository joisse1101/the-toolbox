# Proposal

## Why

`/jois-git:write-issue` exports a canvas's artboards with a regex script (`bundle-artboard.mjs`) that was checked on one canvas only. Users report that the exported boards load a script that does not work and that some stylesheets are not saved. The Artifact tool's `read` saves only the board file, and the script then points every `/_blob/` stylesheet link at one `design-system.css` and removes only `support.js`, so a board with a second stylesheet or another script is silently wrong. The canvas's own Share > Export in claude.ai maps these files correctly, but no tool can call it, so the command needs a safe fallback that uses it.

## What Changes

- The bundle script names every distinct `/_blob/` link it finds, so a board with more than one stylesheet link is reported and not collapsed into one file without a word.
- The bundle script reports each script that is not the canvas's own `support.js` or logic script, instead of leaving the tag in the file.
- The bundle script finishes with a scan of each bundled file for references that only claude.ai can serve, and exits with a distinct code when it finds any.
- `/jois-git:write-issue` treats a leftover reference as a failed export: it names the board and the path, and asks the user to export the canvas with Share > Export and give the zip's path.
- Given a zip, the command unzips it into `.scratch/<name>-design/`, runs the same leftover scan and the same secret scan, and goes on.
- New test boards with a second stylesheet, a second script and a runtime-built `/_blob/` link.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `toolkit-write-issue`: the requirement "Artboards are exported as standalone files" gains the leftover scan, the stop on a leftover reference and the manual-export fallback.

## Impact

- `toolkit/skills/jois-story-plan/bundle-artboard.mjs` and its test file `toolkit/tests/story/bundle-artboard.test.mjs`, with new fixtures under `toolkit/tests/story/fixtures/boards/`.
- `toolkit/commands/jois-git/write-issue.md`: step 5 of the design export, its `allowed-tools` line (an unzip command) and its version.
- `toolkit/skills/jois-story-plan/SKILL.md` prints the script's new report lines in its copy step. It never asks for a manual export, because a plan run has no user waiting.
- No change to the viewer, the data folders or the design skills.

Wiki pages:
- modified wiki/toolkit/Command-Details.md
