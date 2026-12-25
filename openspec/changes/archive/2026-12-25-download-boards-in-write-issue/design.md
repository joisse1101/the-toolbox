# Design

## Context

`read-artboards-with-replacement-tools` had `write-issue` read each file with `read_file` and `path` and save the text with `Write`. It avoided the `paths` form because the client chooses where those files land. `save-plan-design-copies` later adopted `paths` for `jois-story-plan`, and `references/reading-sources.md` of that skill holds the working steps.

Checked on 2026-12-25 with real canvases, read only: `read_file` with `paths` saved every requested file outside the project, kept each file's path below `project/`, and printed the full path of each.

## Goals / Non-Goals

**Goals:**
- A saved file equals the canvas file whenever the download works.
- The text of a stylesheet stays out of the conversation.

**Non-Goals:**
- Fetching other files of the canvas. `include-canvas-files-in-exports` does that.
- Any change for a session that has the `Artifact` tool.

## Decisions

### D1. Same steps as the plan skill

`list_files` with the canvas link as `slug`, then `read_file` with the same `slug` and `paths` (at most 32 a call) and no `path`, then one `cp "<printed path>" .scratch/<name>-design/raw/<name>` per file, after `mkdir -p`. The command names the steps itself instead of pointing at the plan skill's reference file, because that file also holds rules for planning that do not apply here.

### D2. Only the printed paths are read outside the project

The command copies the exact paths the tool printed and reads nothing else outside the project. This is the same limit as in the plan skill.

### D3. `allowed-tools`

The line gains `mcp__claude-artifacts__list_files`, `Bash(cp *.scratch/*)` and `Bash(mkdir -p *.scratch/*)`. The line approves tools in advance, so this only avoids permission prompts.

## Risks / Trade-offs

- [The download is refused for a canvas someone else has written to] → The text fallback stays, per file.
- [The user's rule never to read outside the project] → Limited by D2 to files the tool just saved for this run, as already accepted for the plan skill.
