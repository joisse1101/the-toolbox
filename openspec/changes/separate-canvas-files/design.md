# Design

## Context

The bundle script names a copy after its path on the canvas, and the design system stylesheet always `design-system.css`. Plan runs the script once per canvas into one `designs/` folder. After `refetch-canvas-files`, the fetched canvas files of each canvas lie in a folder of their own, but the reader agent still saves every design system stylesheet as `.scratch/artifacts/bundle.css`.

A canvas name is lowercase kebab-case and unique in the data folder. An old row can hold a full link in its place.

## Goals / Non-Goals

**Goals:**
- Two canvases in one slice never overwrite each other's files, from the first read to the saved copy.

**Non-Goals:**
- Two canvases that both hold a board with the same stem. The slice's `copies:` section looks boards up by stem alone, so that is a separate limit.
- Renaming files in slices that are already saved.

## Decisions

### D1. `--canvas <name>` puts the name after the prefix

`design-system.<canvas>.css` and `design-system.<canvas>.<path with - for />`. The slice writer keeps every file whose name up to the first dot is `design-system`, and a canvas name holds no dot, so the kept files need no change there. The script checks the name against the kebab-case pattern, because it becomes part of a file name.

One folder per canvas under `designs/` was considered. It was rejected because the slice writer, the `copies:` lookup and the commit step all read the top level of `designs/` only.

A hash of the content in each name was considered too. It was rejected because every changed stylesheet would leave another file behind in the committed folder.

### D2. The name is given only when a slice has more than one canvas

Most slices use one canvas. Their file names, and the texts of the agents that look for `design-system.css`, stay as they are. The cost is that a slice that gains a second canvas keeps an unused `design-system.css` until archive removes the folder.

### D3. The working copies are kept apart as well

With more than one canvas, the reader agent, and plan when it downloads for the reader, save each design system stylesheet as `.scratch/artifacts/bundle.<canvas>.css`. With one canvas the name stays `bundle.css`. A canvas recorded only as an old link is called `canvas-<n>`, its place in the checker's `canvases:` section, so that both name it the same way and no link reaches a file name.

## Risks / Trade-offs

- [The reader and plan must agree on the names] → Both texts state the same rule, and a wording test on each pins it.
- [A slice redrawn from one canvas to two keeps an unused `design-system.css`] → It is harmless, and archive removes the folder.
