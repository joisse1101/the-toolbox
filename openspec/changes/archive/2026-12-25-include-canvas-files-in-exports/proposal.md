# Proposal

Depends on: download-boards-in-write-issue

## Why

A screen can link stylesheets and images that are stored on its own canvas, such as `app/tokens.css`. Neither `/jois-git:write-issue` nor `jois-story-plan` fetches them, so the bundle script reports each one as missing. A read-only check on 2026-12-25 of 32 screens from three real canvases found this in all 18 sampled screens of two canvases, and in none of the 14 of the third. It is the main reason `write-issue` asks for a zip. `jois-story-plan` saves the same screens without their styles, flags them and does not commit them.

## What Changes

- The bundle script copies each stylesheet and image that a screen links, when the file is saved beside the screen, into the output folder and points the link at the copy.
- For a linked file that is not saved, the script prints its path on the canvas, so the caller can fetch it.
- `write-issue` and `jois-story-plan` fetch the files the script names and run it once more.
- A script stored on the canvas is still a leftover, because it needs claude.ai's own runtime. The script names the live components that will not show.
- The slice writer keeps these copied files when it removes the copies of screens no task names any more.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `plan-stories-skill`: the bundle script includes canvas files, and plan fetches and keeps them.
- `toolkit-write-issue`: the export includes the canvas files a screen links.

## Impact

- `toolkit/skills/jois-story-plan/bundle-artboard.mjs`, `write-diagram.mjs`, `SKILL.md`, and their tests under `toolkit/tests/story/`, with new made-up fixtures.
- `toolkit/commands/jois-git/write-issue.md` and `toolkit/tests/test_write_issue_command.py`.
- `toolkit/agents/task-applier.md`: one phrase on the stylesheets a copy links.
- The installed copies under `~/.claude` change only when the user reinstalls them.

Wiki pages:

- modified wiki/contributing/toolkit/Command-Details.md
- modified wiki/user-guide/viewer/Story-Skills.md
- modified wiki/user-guide/Story-To-Code.md
