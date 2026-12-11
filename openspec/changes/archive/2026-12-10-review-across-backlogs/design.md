# Design

## Context

The review file format, its validation and its apply logic live in `viewer/shared/review/review.ts`, and `viewer/scripts/sync-skill-logic.ts` copies it into `toolkit/skills/jois-story-review/lib/` and `toolkit/skills/jois-story-propose/lib/`. `validateFindings(findings, backlog, { requireTitles })` checks rows against the one reviewed backlog, so a `Depends On` `add` to another backlog's story is refused today, although the review's mechanical checks (`backlog-checks.js`, fed `otherCodes`) already accept such a link.

The viewer already moves stories between backlogs: the Stories tab's Migrate (`viewer/frontend/src/tools/backlog/features/stories/useMigrateFlow.ts`, `MigrateDialog.tsx`) uses `migrateStories` in `viewer/shared/backlog/proposals.ts` and `moveReviewRows` and `moveDesignRows`, writes the target first and the open backlog last, and relinks every other backlog on save. The editor deletes a story through `useBacklog`'s `delete` action with a confirmation, and the save relinks other backlogs (`''` = deleted). `viewer/frontend/src/tools/backlog/shared/useOtherBacklogs.ts` loads the other backlogs for the Editor.

Change 1 (archived as `shared-lexicon`) gave every backlog one lexicon, so a moved or split story meets the same terms.

## Goals / Non-Goals

**Goals:**
- The review reads every backlog of the data folder and still writes only the given backlog's review file.
- Whole-story `move` and `delete` rows, applied with the viewer's existing Migrate and delete.
- A split's new story created directly in another backlog.
- `Depends On` rows that name another backlog's story pass the writer; rows naming no story in the data folder still fail.
- `move` and `delete` refused for a frozen story.

**Non-Goals:**
- Reviewing several backlogs in one run (rejected in the issue).
- Explore and propose across backlogs (Change 3).
- A new column in the review CSV.

## Decisions

### How review picks the target backlog for a move (open question of the issue)
By Epic first, then by links; never by asking during the run. The review proposes a move only when another backlog holds the Epic (or Feature) the story belongs to, or the stories it links to. It names that Epic and those stories in the Reason, and every `move` row is `confirm`, so the user makes the final call at Apply, in the migration dialog. When two backlogs fit equally, it asks with a Clarifications `append` instead of guessing.

The lexicon was rejected as the deciding signal: after Change 1 every backlog shares one lexicon, so terms no longer tell backlogs apart. Asking the user during the run was rejected because the review is a long, mostly unattended pass whose output is already a list of suggestions to confirm; the Apply step is the place for the decision, and an extra question per story would slow every review.

### Whole-story rows use the existing columns
Rather than a new column, two Field values carry the whole-story actions:
- `Backlog` with `move` (`Current` = the reviewed backlog, filled by the writer; `Suggested` = the target), and with `add-story` on a `NEW-<n>` (`Suggested` = the backlog the new story is created in).
- `Story` with `delete` (`Current` = the story's Title, filled by the writer; `Suggested` empty).

This keeps `serializeReview` and `parseReview` unchanged in shape, so an older file reads as before and Excel shows the same columns. `ALLOWED_ACTIONS` gains `Backlog: ['move']` and `Story: ['delete']`; `add-story` rows already accept any field. A delete's `Suggested` is the one row kind that is empty, because there is no new value to suggest; the writer's "Suggested is empty" check makes that one exception.

`move` and `delete` rows take no Group, and a story with one of them takes no other finding in the same input, because applying the move or delete would make the others meaningless. Rows from an earlier run on the same story are not checked: after a move they travel with the story (as Migrate already does), and after a delete they become orphans, which the Review tab already lists.

### The validator learns the data folder
`validateFindings` gains an optional third-argument field `dataFolder: { backlog: string; others: { name: string; stories: Story[] }[] }`. Without it the validator behaves as before (so the portal's own calls and old tests are unchanged). With it:
- a `move` or `Backlog` target must be the name of an `others` entry;
- a `Depends On` `add` target may be a code held by a story in `others`, checked against its Title by `resolveStoryRef` with the same `requireTitles` rule;
- an `add` target held by no story in the reviewed backlog or in `others` is still rejected.

`write-review.mjs` (in both the review and the propose skill) reads every other backlog through `listBacklogs` and `loadBacklog` and passes `dataFolder`. `fillCurrent` fills `Current` for the new rows.

### State and apply in shared logic
`suggestionState` and `editState` treat the new rows:
- `move`: stale when the story is gone, or when the target is not a backlog the caller lists (`suggestionState` gets an optional `backlogs` list; without it the target is not checked); frozen when the story is frozen.
- `delete`: stale when the story is gone; frozen when it is frozen.
- `Backlog` on `add-story`: never stale on its own, as other `add-story` rows.

`applySuggestions` keeps applying in-backlog edits only. A unit that holds a `move` or `delete`, or a split with a `Backlog` row, is not applied by it: it returns `{ error }` naming the action, and the portal routes the unit to its own path. `acceptAll` already skips `confirm` rows, so it never moves or deletes.

A new pure function `splitAcrossBacklogs({ source, target, rows, headers, initials, targetInitials })` applies a split whose new stories go to other backlogs: it narrows the original and creates the local new stories through `applySuggestions`, builds the remote new stories with `buildNewStory`, places them in each target with the same placement as `migrateStories` (after the last story of the Epic, renumbered with the target's initials), and then sets the group's `Depends On` links to their final codes. It returns every changed backlog or `{ error }`, so nothing is written unless all of it is ready.

### Viewer paths for the new rows
The Migrate flow moves from `features/stories/` to `tools/backlog/shared/` (with `MigrateDialog.tsx`), because a feature never imports another feature and the review feature now needs it. It gains an optional preset target. Apply on a `move` row marks the row `applied` in the open review file, then opens the migration for that one story with the target chosen; Cancel puts the row back to open. Marking first keeps the move row out of the rows that travel with the story.

Apply on a `delete` row runs the editor's delete for that story, with its existing confirmation, then marks the row `applied`. Apply on a split with a `Backlog` row writes each target first and the open backlog last, as the migration does, and relinks through the open backlog's save.

### The review reads the other backlogs in one section
`read-backlog.mjs` gains the section `others`: for each other backlog, its name and initials, then one line per story with ID, Title, Epic, Feature, User Story, Sprint points, Depends On and a frozen mark. Criteria are left out to keep the section small; a story worth a closer look is found by its Title in the report, and the review never writes rows for it anyway. The menu lists the section with its size.

## Risks / Trade-offs

- [A wrong `move` or `delete` loses work] → both are always `confirm`, both go through the viewer's existing confirmation, and a migration or delete never touches a frozen story.
- [The `others` section is large in a big data folder] → one line per story without criteria; the menu shows its size, and the skill reads it once.
- [The split across backlogs adds a second write target to Apply] → it reuses the migration's order (targets first, open backlog last) and its pure placement, so a failed write leaves the open backlog as it was.
- [Moving the Migrate flow to `shared/` touches the Stories tab] → the move is mechanical; the Stories tab imports it from its new place and its behaviour does not change.

## Migration Plan

No data migration. Old review files read as before. Older skill copies are regenerated by the sync script in the same change.

## Open Questions

None left for this change.
