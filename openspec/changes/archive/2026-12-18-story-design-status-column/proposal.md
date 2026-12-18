# Proposal

## Why

In the story-to-code flow, a user cannot tell from the viewer which stories already have a design, or whether that design still matches the story. To find out, they have to open `<backlog>/design-index.csv` or run `jois-story-design`. The viewer can already read that file and the checks it needs already exist in `viewer/shared/`, so it can show the design state of each story without changing any data.

## What Changes

- The Stories tab gets a read-only **Design** column, at the end of the table, with one of four states per story:
  - **Designed**: the story has design rows, they match its current title and criteria, and every criterion has artboards (a failure criterion has an error-state artboard).
  - **Out of date**: the story's title or criteria changed after it was designed.
  - **Gaps**: the rows match the story, but some criterion has no artboard, or a failure criterion has no error-state artboard.
  - Blank: the story has no design rows.
- When a story is both out of date and has gaps, it shows **Out of date**, because the design has to be updated before its gaps matter.
- The cell's tooltip names the state, the next step (plan the story, or update the design with `jois-story-design`), and the criteria affected.
- The column sorts like the other columns. It has no filter.
- The viewer reads the open backlog's `design-index.csv` when the backlog opens and again on tab focus, through the existing file API. A missing file shows every cell blank. A file that cannot be read shows one message above the table, and the cells stay blank.
- After the build, the `ui-reviewer` agent checks the built column against the UI design principles and the spec's scenarios, and the `ui-designer` agent then records the finished column on the viewer's pages canvas on claude.ai, so the canvas matches the code.
- No data changes: no new file, column or API, and `designs.json` stays out of the server's reach. "Designed" therefore means "every criterion has artboards and the index matches the story", not that the user signed the design off. A story in a designed scope that has not been drawn yet shows blank, like a story never meant to be designed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-story-editor`: the Stories tab requirement lists the new Design column, and a new requirement defines its states, tooltip, sort and the handling of a missing or unreadable design index.

## Impact

- Frontend: `viewer/frontend/src/tools/backlog/features/stories/` (column list, table cell, sort, tab), and the backlog tool's loading of the open backlog's design index.
- Shared code: reuses `buildDesignIndex`, `compareIndex` and `checkCoverage` from `viewer/shared/skill-support/design-index.ts` and `parseDesignIndexCsv` from `viewer/shared/design/design-index-csv.ts`, unchanged.
- Backend and API: none. `design-index` is already a readable kind, and a missing file already reads as empty.
- Data files: none.
- Design canvas: the repo has no `designs.json` yet, so this change creates it at the repo root, records the user's design system and pages canvas in it through `jois-design`'s scripts, and adds `/designs.json` to `.gitignore`. The pages canvas on claude.ai then gets the Stories tab artboards. The canvas name and link stay in the git-ignored file and never enter a tracked file.
- Tests: a new frontend test for the pure status function and the sort.

Wiki pages:
- modified wiki/viewer/Viewer-Guide.md
- modified wiki/viewer/architecture/Portal.md
