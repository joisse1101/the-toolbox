# Proposal

## Why

The Stories table's Design column shows a blank cell for every story with no design rows, which reads as "not designed yet". Some stories never need screens (a data fix, a background job), but the user cannot say so, so they look unfinished forever. See GitHub issue 208.

## What Changes

- A story gets an optional `No design` column in the backlog CSV (`Yes` or empty, written only for a marked story) and a `noDesign` field on the story model. Older files still load, and other tools keep the column when they save.
- The Editor story header gets a "No design needed" checkbox with a tooltip. It is disabled on a frozen story, which keeps its saved value.
- The Stories table's Design column gets a fourth state, "Not needed", with an icon, a muted colour and its own tooltip. The mark wins over old design rows and over an unreadable design index. Sorting puts it after Designed and before blank cells.
- On a phone the Stories table keeps all its columns and scrolls sideways, and the Editor header controls wrap.
- Out of scope: the story-design and story-plan skills skipping marked stories (a separate change, "skills-skip-no-design-stories"). Copies of the shared model that sync into `toolkit/skills/*/lib/` are regenerated, with no change to skill behaviour.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-story-editor`: the Design state, tooltip, sort and index-failure requirements gain the Not needed state, and new requirements cover the saved No design mark, the Editor checkbox and the phone layout.

## Impact

- `viewer/shared/types.ts`, `viewer/shared/backlog/model.ts`: the `noDesign` field, the `No design` column (read, written, added to a file that lacks it).
- `viewer/frontend/src/tools/backlog/features/stories/` (`design-status.ts`, `StoriesTable.tsx`, `StoriesTab.tsx`), `viewer/frontend/src/tools/backlog/shared/story-form/` (`StoryHeader.tsx`, `StoryForm.tsx`), `features/editor/EditorTab.tsx`, `backlog.css`.
- Generated skill copies of `model.mjs` from `viewer/scripts/sync-skill-logic.ts`; starting backlog files gain the column; tests and sample data.

Wiki pages:
- modified wiki/user-guide/viewer/Viewer-Guide.md
- modified wiki/contributing/viewer/architecture/Portal.md
- modified wiki/contributing/viewer/architecture/Logic-Layer.md
