# Design

## Context

`mark-no-screen-criteria` settles what a gap is, in `checkCoverage` of `viewer/shared/skill-support/design-index.ts`. The portal turns `compareIndex` and `checkCoverage` into a state per story inside `story-status.ts` (`designEntry`), where the skills cannot use it. `write-freeze.mjs` checks each requested story in turn (ID, initials, open clarification), puts a failing one in `refused` with a reason, and freezes the rest. `check-design-index.mjs` reports a story without rows only when `designs.json` covers its scope, and it stops when the backlog has no design file at all. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**

- The portal, plan and the freeze writer give the same answer for the same story.
- The user learns of every gap in one reply, before a canvas export or an agent costs time.

**Non-Goals:**

- No new check in `jois-story-verify`. The writer is the backstop, and a verify finding would come after the slice is written.
- Plan does not start the design skill itself. It ends with the command, as it does for a stale design.
- No unfreeze of stories that were frozen with gaps.
- `jois-session-status` still counts a story with any design rows as designed. Its suggestion can name a Feature that plan then stops on, which is a follow-up.

## Decisions

### One function gives a story's design state

`design-index.ts` gets a pure function that takes the rows and the stories and answers per story: no design needed, no rows, changed (with the old title and the criteria removed and added), gaps (each criterion with what it lacks) or complete. `story-status.ts` uses it in place of its private `designEntry` logic and keeps its own labels, tooltips and types. `write-freeze.mjs` uses the generated copy. The alternative, repeating the two calls in the writer, would let the two answers drift apart.

### The writer refuses per story

A design refusal joins the existing `refused` list, after the ID, initials and clarification checks, so a story with an open question is still reported as not ready. Each `refused` entry gets a `kind` (`no-id`, `initials`, `clarification`, `design`), so tests and callers need not match on wording. An already frozen story is reported as `already` and its design is not checked. The index is read only when a requested story needs it, and an index that cannot be read is an error for the whole run, because no story's design can then be known. A missing file counts as no rows.

### Plan's gate is the writer's check run

"Find the design" runs `write-freeze.mjs <backlog> --check` with every story in scope, before the export step. The checker cannot be the gate, because it does not report a story without rows outside a designed scope. The checker still runs when rows exist, for stale rows, canvas names and the gaps of frozen stories, which become the warning. A story refused for its ID or initials is handled as today. Plan runs the same check once more just before the yes/no.

The rule holds in describe-only mode too, because that mode also freezes its stories.

### The warning belongs to the status entry

`StatusEntry` already has `gaps`. A Planned entry carries them, and the cell shows the warning when a Planned entry has any. The status, the filter and the sort rank stay as they are. A frozen story with no rows gets no warning, because stories without screens were planned before this rule and would all be flagged. The icon uses the existing `--warn-text` colour.

## Risks / Trade-offs

- [A backlog with no screens needs one tick per story before its next plan] → The stop names each story and the box, and the wiki says so.
- [A design run made during a plan run changes the index] → The second check run before the yes/no catches it, and the writer checks again at the freeze.
- [An index with `no-screen` rows and an old plan skill] → Covered by the reinstall note of `mark-no-screen-criteria`.
