# Design

## Context

A canvas stores its files under `project/`. A screen links a stylesheet either as `/_blob/<hash>`, which the bundle script maps to `design-system.css`, or by a path relative to `project/`, such as `app/tokens.css`. The script does not handle the second form.

Checked on 2026-12-25 on real canvases, read only, with the names left out here:

| Canvas | Screens sampled | Result today | What they link |
| --- | --- | --- | --- |
| A | 14 | all clean | one `/_blob/` stylesheet |
| B | 12 | all flagged | four or five stylesheets of the canvas, a web font, and in two screens a component script |
| C | 6 | all flagged | two stylesheets of the canvas and a component script |

With the canvas's files placed in the output folder, only the web font and four unfilled links of canvas B were still reported. Both are notes after `narrow-design-export-check`.

The component script expects claude.ai's runtime (`support.js` and React) to call it, and no tool serves that runtime. A component in an `<x-import>` tag therefore cannot show in a bundled file.

## Goals / Non-Goals

**Goals:**
- A screen that only links stylesheets and images of its canvas exports cleanly.
- What still cannot be exported is named in words the user understands.

**Non-Goals:**
- Drawing live components, or the `<sc-if>` and `<sc-for>` template blocks, without the canvas's runtime.
- Following references inside a copied stylesheet. They are reported.
- Fetching anything in the script itself.

## Decisions

### D1. The folder of the board mirrors `project/`

The script looks for a linked file at the same relative path from the board's own folder. The callers save a canvas file `project/app/tokens.css` as `raw/app/tokens.css` or `.scratch/artifacts/app/tokens.css`. This needs no new option. A path that leaves that folder is never read.

### D2. Copies are flat and start with `design-system.`

`app/tokens.css` becomes `design-system.app-tokens.css`: the path with each `/` turned into `-`, after the prefix. Keeping the subfolders was considered. It would need no change to the links, but both zip commands of `write-issue` flatten a list of files, and the slice writer looks only at the top level of `designs/`. When two paths give the same name, the script stops with exit code 1 and names both.

The slice writer deletes files in `designs/` whose name up to the first dot matches no task. It will keep the ones where that part is `design-system`, which covers the old file and the new ones.

### D3. The script names the missing files, the caller fetches them

A missing stylesheet or image gives its leftover line and one line `missing canvas file: project/<path>`, each path once. The caller checks the path against the canvas's file list, downloads it as it downloads a board, and runs the script once more. One repeat is enough, because references inside a stylesheet are not followed. The alternative, downloading every file of the canvas up front, was rejected because a canvas can hold large images that no named screen uses.

### D4. A component script stays a leftover

The script is not copied, its tag stays reported as today, and a line `components not shown: <names>` lists the components of the board's `<x-import>` tags. The user then chooses as `continue-with-incomplete-export` describes. Dropping the tag and exiting 0 was rejected, because the screen would lose its buttons and fields with no stop.

### D5. `design-system.css` is still written

`--css` stays required and `design-system.css` is always written, even when no screen links it. This keeps the callers, the readers and the existing tests unchanged.

## Risks / Trade-offs

- [Canvas C still asks the user to choose] → Expected: its screens depend on live components. The line now says which ones, and the canvas's own export is the recommended choice.
- [Two canvases in one slice hold different files at the same path] → `bundle.css` already has this limit under `.scratch/artifacts/`. Plan bundles the boards of one canvas at a time and says so when a path repeats with other content.
- [A copied file of a screen that no task names any more stays in `designs/`] → It is small, and archive removes the whole folder.
- [Text of a canvas file is written by others] → It is data. It is copied without being read into the conversation, and the secret scan covers it in `write-issue`.
