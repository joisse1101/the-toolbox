# Proposal

## Why

The Stories tab shows how far a story's design has got, but not whether the story is planned or built, and it cannot filter by any of these. A team lead who wants to know what to work on next has to combine the Design column, the snowflake and the slice folders by hand.

## What Changes

- The **Design** column of the Stories tab becomes a **Status** column that shows the furthest stage a story has reached: Not started, Design in progress, Design complete, No design needed, Planned or Built.
- Design in progress replaces the states Out of date and Gaps. Its tooltip still says which of the two it is and lists the criteria. Design complete replaces Designed, and No design needed replaces Not needed. A story with no design, which had an empty cell, now reads Not started.
- Planned is a frozen story. Built is a frozen story whose slice is archived. The viewer reads the archived slices to know this, through a new read-only route, and writes nothing.
- A multi-select **Status** filter sits beside the Epic and Feature filters and combines with them and the search.
- The colours are calm: no status uses red. Rows with missing fields keep their present marking.
- When `design-index.csv` cannot be read, the message also says which statuses are blank and what to do, and the filter disables the statuses it cannot know.

Not included: a Building status, a check of a story's dependencies, setting a status by hand, and the Editor's story list.

## Capabilities

### New Capabilities
- `story-status`: the status of a story as the Stories tab shows it, where each status comes from, its tooltip, sorting and filtering by it, and what happens when a source cannot be read.

### Modified Capabilities
- `user-story-editor`: the Stories table has a Status column in place of Design, and the four requirements on the design state move to `story-status`.

## Impact

- Backend: a new route in `viewer/backend/server.ts` and a reader of slice folders in `viewer/backend/storage/`. No existing route changes.
- Frontend: `viewer/frontend/src/tools/backlog/features/stories/`, `BacklogTool.tsx`, `backlog.css` and `viewer/frontend/src/shared/api/files.ts`.
- Shared: the reply type in `viewer/shared/types.ts`, and one comment in `viewer/shared/backlog/model.ts` that names an old state, which the sync script copies into the skills.
- Data: no file format changes and nothing to migrate. No new dependency.
- Design: the artboards `stories-table-*` and `backlog-stories-*` on the canvas "Toolbox Viewer Pages" (`toolbox-viewer-pages` in the git-ignored `designs.json`).

Wiki pages:

- modified wiki/user-guide/viewer/Viewer-Guide.md
- modified wiki/user-guide/Story-To-Code.md
- modified wiki/contributing/viewer/architecture/Portal.md
- modified wiki/contributing/viewer/architecture/Data-Folder.md
