# Proposal

Depends on: none

## Why

A claude.ai canvas holds at most 512 files, and a real canvas of 494 screens has reached 500. FigCraft, an open-source design app with files on the user's own disk, states no limit on pages or frames, and Claude can drive it with no window open. It has no HTML import, so the existing screens need a converter before any skill can move to it.

## What Changes

- A new skill, `jois-figcraft-convert`, turns a claude.ai "Entire project" export and its design system into one FigCraft file (`.figcraft`). It opens each screen in a browser, reads what is drawn, and creates the same layers in FigCraft with no model involved.
- Each canvas page becomes a FigCraft page, and each screen becomes a frame that keeps the screen's name. The design system comes over whole: tokens with their themes, every variant of each component, and the written rules.
- Converted screens are linked to the design system: a part that came from a component is an instance of it, and a value that came from a token is bound to it. A later change of either shows on every linked screen.
- Each converted screen is compared with the original in the browser. A report lists lost text, elements out of place and anything the converter could not carry over.
- A setup script connects Claude Code to FigCraft's MCP server (the connection that lets Claude use the app) once for all projects, limited to one folder the user names.
- The converter is tried in three steps: made-up screens, then this repo's own design system and canvas, then a large real canvas with its design system. A step that misses the bar stops the work, and the next two changes do not start.

No design skill uses FigCraft yet. The next two changes do that.

## Capabilities

### New Capabilities

- `figcraft-conversion`: turning a claude.ai canvas export and design system into a FigCraft file, with a check of each screen against its original.
- `figcraft-connection`: finding the installed FigCraft and connecting Claude Code to it, limited to a named folder.

### Modified Capabilities

None.

## Impact

- New `toolkit/skills/jois-figcraft-convert/`, with tests and made-up fixtures under `toolkit/tests/story/`. It reuses the zip reader, the local web server and the browser call of `toolkit/skills/jois-story-plan/canvas-export/`.
- Needs FigCraft 0.21.0 and `playwright-cli`. No package is added.
- The setup script writes one entry to the user's own Claude Code settings, which the user chose.
- Converted files and reports of real canvases stay under `.scratch/` and are never committed.

Wiki pages:

- added wiki/user-guide/toolkit/FigCraft.md
- modified wiki/user-guide/toolkit/Toolkit-Guide.md
- modified wiki/contributing/toolkit/Command-Details.md
- modified wiki/_Sidebar.md
- modified wiki/Home.md
