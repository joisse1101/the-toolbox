# Design

## Context

Plan's steps run in this order: find the design, dispatch the reader, design checkpoint, draft, ask the yes, write, save the copies, verify, freeze, commit. The copies are made late, so a problem with them was found only after the yes, and the user learned about it from the final report.

In the run that started this change (2026-12-30), all 63 copies of three slices were flagged because of one component script. Plan followed its rule, committed the plans alone, and explained this at the end. The user had to ask twice before the copies were committed.

The export script, its commands and its exit codes are in the design of `pack-canvas-export`.

## Goals / Non-Goals

**Goals:**

- One set of screen files from the reader to the validate step.
- The user hears about a problem while it can still be fixed.

**Non-Goals:**

- Changing how a design is found, indexed or linked in `Design` lines.
- Converting the copies of slices that are already planned. They are read as they are until a redraw.

## Decisions

### D1. The export is asked for in "Find the design"

That step already resolves each canvas name to its link, and nothing has been read yet, so the wait costs nothing. The question uses `AskUserQuestion` with "The zip is saved" and "Plan without saved screens". The reply before it gives the link, the steps and the folder. Asking after the yes was rejected, because a problem would again show up too late.

The steps name "reload the canvas", because the export holds what the browser tab had.

### D2. Exports live in `.scratch/canvas-exports/<canvas>/`

The folder is shared by all scopes of a worktree, so one zip serves several slices. The newest `*.zip` counts, whatever its name, so the user never has to rename a file. Plan makes the folder before it asks, so that it shows in the browser's save dialog. Plan deletes no older zip.

`<canvas>` is the canvas name of the `Design` lines, or `canvas-<n>` for an old full link, where `<n>` is its place in the checker's `canvases:` section, as today.

### D3. The pack is made twice from the same zip

Before the reader, plan packs all artboards of the scope into `<working folder>/designs/<canvas>/` and checks them. After the yes it packs only the artboards that the `Design` lines name into the slice folder, from the same zip. Plan notes the zip's file name in `notes.md`, so a zip saved in between is not picked up by accident. Copying the first pack was rejected, because the slice can use fewer artboards, and the script already knows which shared files each one needs.

### D4. An incomplete screen is committed, a private link is not

The old rule used one flag for both cases. A screen with a gap still shows most of the design, and its record tells the next reader about the gap, so leaving it out only hides information. A claude.ai link in a repository that may become public is a leak, so the script does not write that screen at all.

### D5. A folder per canvas, always

`designs/<canvas>/` is used also when the slice has one canvas. It makes the file names of two canvases independent, and gives each pack its own record. The read script looks in the canvas's folder first, then directly in `designs/` for older slices.

`write-diagram.mjs` prunes by the names directly in `designs/`. It keeps doing that, and also removes, through its record, a pack whose canvas no `Design` line names any more. After a pack is saved for a slice that held older copies, the older `<stem>.html`, `<stem>.dc.html` and `design-system.*` files of the packed screens are removed, so that no reader finds two versions.

### D6. The `.gitignore` line goes

The line `<data folder>/*/slices/*/designs/*.dc.html` kept raw boards with claude.ai links out of git. The export script now does that by refusing them. A new block therefore does not hold the line.

A project with the older block needs no change, because `*` in an ignore line stops at `/`, so the line does not match `designs/<canvas>/<stem>.dc.html`. It still hides raw boards that an earlier version saved directly in `designs/`, so the docs say to leave it. This was found while building; the plan first assumed that the line had to go.

Another line of a project, such as `*.dc.html`, can still ignore the screens. Plan finds it with `git check-ignore -v`, prints it, and gives the commands that commit the copies after the user removed it. Plan never edits `.gitignore`. Naming the files `.html` instead was rejected, because the screens link to each other and import each other by their exported names.

### D7. Agents get the pack's path, not new steps in their briefs

`read-diagrams.mjs` still prints one path per artboard, and `apply` and `validate` still pass it on. The agent files say what a packed screen is: read `pack.json` in the same folder first, read the source for texts, data, component names and settings, and serve the folder to see it drawn. `index.d.ts`, when present, documents the components.

## Risks / Trade-offs

- [The runtime adds about 230 KB per slice to git] → Git stores the same file once for all slices, and archive deletes the folder.
- [The project's linter or formatter picks up the packed scripts] → The folder is in the data folder, which starts with a dot by default. The wiki names the folder to exclude when a tool does reach it.
- [The user exports from an old tab] → The steps say to reload. The checkpoint names the zip's file and its time, so an old one can be noticed.
- [An unattended run cannot answer] → Plan is an interactive skill, and a headless run gets the answer in its prompt, as today.
- [Slices planned with older copies keep their gaps] → A redraw replaces them. The wiki says so.
- [A real export with live components has not been seen] → Task 5.1 tests the whole flow with a made-up export. The first real run shows the rest, and the check reports it before the yes.

## Migration Plan

1. After the merge, the user reinstalls `jois-story-plan`, the four agents and the `jois-code` commands together.
2. A project with the older `.gitignore` block needs no change.
3. To go back, reinstall the earlier version. Copies already committed can still be read as text by the older agents.
