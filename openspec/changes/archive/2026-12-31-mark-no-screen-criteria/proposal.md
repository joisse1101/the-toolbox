# Proposal

Depends on: none

## Why

Some acceptance criteria have nothing to draw, such as "then an audit record is saved". The design index has no way to say so, so such a criterion counts as a design gap forever: the "No design needed" mark covers only a whole story. A later change refuses to freeze a story with design gaps, and without this mark those stories could never be frozen.

## What Changes

- The `Kind` column of `design-index.csv` gets a third value, `no-screen`, for a criterion that has nothing to draw. Files that hold only `main` and `failure` stay valid as they are.
- A `no-screen` row names no artboard. A row that does is refused on read and on write.
- The shared gap check counts a `no-screen` criterion as covered, so the design checker reports no gap for it and the portal can show its story as Design complete.
- A full design run proposes the mark for each criterion with nothing to draw, and saves it only after the user confirms.
- Update-index mode can set or remove the mark without a design run, also on a story whose text has not changed, and on a frozen story.
- When the text of a marked criterion changes, the mark is confirmed again.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `story-design-skill`: the index holds the `no-screen` kind, the writer and the checker accept it, and both modes of the skill propose it and save it after the user confirms.
- `story-status`: a `no-screen` criterion is not a gap, so it does not keep a story at Design in progress.

## Impact

- Code: `viewer/shared/design/design-index-csv.ts`, `viewer/shared/skill-support/design-index.ts`, `viewer/frontend/src/tools/backlog/features/stories/story-status.ts` (tooltip text), `toolkit/skills/jois-story-design/write-design-index.mjs` and `SKILL.md`, and the generated copies under `toolkit/skills/*/lib/` and `toolkit/skills/*/references/`.
- Conventions: `viewer/shared/guidelines/design-conventions.md`.
- Compatibility: an older installed copy of the design or plan skill refuses a whole `design-index.csv` that holds `no-screen`, so the user reinstalls both skills together after the merge.

Wiki pages:

- modified wiki/user-guide/viewer/Story-Skills.md
- modified wiki/user-guide/viewer/Viewer-Guide.md
- modified wiki/contributing/viewer/architecture/Story-Skills-Internals.md
