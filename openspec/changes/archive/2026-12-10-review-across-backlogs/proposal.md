# Proposal

## Why

The review skill sees only the backlog it is given, so it cannot suggest what a data folder with several backlogs needs: moving a story to the backlog it belongs in, splitting a story into another backlog, linking to a story in another backlog, or deleting a story that is no longer needed. The user does these by hand in the viewer and keeps track of them elsewhere. This is Change 2 of issue #178; Change 1 already gave every backlog one shared lexicon, so a moved story meets the same terms.

## What Changes

- `jois-story-review` reads the stories of every other backlog of the data folder as context (a new `others` section of `read-backlog.mjs`). It still reviews, and writes suggestions to, only the backlog it was given.
- The review file gains two whole-story actions:
  - `move`: Field `Backlog`, `Suggested` = the target backlog. Apply runs the viewer's existing Migrate for that story.
  - `delete`: Field `Story`, always `Confidence` = `confirm`. Apply runs the viewer's existing delete.
- A split group may create a new story directly in another backlog: an `add-story` row with Field `Backlog` names the target, and Apply creates the story there.
- The review writer accepts a `Depends On` `add` row that names a story of another backlog of the data folder, and still rejects one that names no story in the data folder.
- The writer rejects a `move` or `delete` row for a frozen story, as it rejects every row for one; the objection stays in the report.
- The review skill's instructions drop "you cannot delete stories" and say when to suggest a move, a delete or a split into another backlog, and how to pick the target.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `backlog-review-suggestions`: new Fields `Backlog` and `Story`, new Actions `move` and `delete`, a split's new story in another backlog, `Depends On` to another backlog, and how each is applied.
- `backlog-review-skill`: the review reads every backlog of the data folder, and suggests moves, deletes and cross-backlog splits.
- `story-migration`: a `move` suggestion is applied by the same migration as the Migrate button.

## Impact

- Shared logic: `viewer/shared/review/review.ts` (format, validation, state and apply of the new rows), `viewer/shared/types.ts`, possibly `viewer/shared/backlog/proposals.ts` (placing a new story in a target backlog). The skill copies are regenerated with `viewer/scripts/sync-skill-logic.ts`.
- Frontend: the Review tab and the story form's suggestions (`viewer/frontend/src/tools/backlog/features/review/`), the Migrate flow moved to `viewer/frontend/src/tools/backlog/shared/` so the review feature can use it, and the delete path of the editor.
- Skills: `toolkit/skills/jois-story-review/` (`read-backlog.mjs`, `write-review.mjs`, `SKILL.md`), and `toolkit/skills/jois-story-propose/write-review.mjs`, which shares the validator.
- Wiki: `wiki/viewer/` pages on the review tab, the story skills and the review format.
