# Proposal

## Why

Change `mark-story-no-design` lets the user mark a story as needing no design, and the viewer already says the design skills skip it. The skills do not yet: a marked story with no rows is reported `new` (the index is stale), and the plan writer refuses it, so the mark blocks slice writing. This change makes the skills match what the viewer promises. See GitHub issue 208.

## What Changes

- `compareIndex` never reports a marked story as `new` or `changed`, and `checkCoverage` skips its rows. A row whose ID is not in the backlog is still `missing`.
- `check-design-index.mjs` (design and plan copies) lists marked stories in a `skipped` line and a `skipped` key of `--json`, and is otherwise silent about them.
- The plan writer (`write-diagram.mjs`) leaves a marked story out of its design check: it needs no rows, stale rows are not refused, and no `Design` line backs its tasks.
- `jois-story-design` leaves a marked story out of the scope and the story index, names it by Title in its reply, and names unticking the checkbox in the viewer as the way to design it. There is no override flag.
- `jois-story-plan` plans a marked story as usual, with no `Design` line.
- The shared guidelines (`product-backlog.md`, `design-conventions.md`, `story-changes.md`) describe the mark; the skill copies regenerate.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `story-design-skill`: a marked story is left out and reported, and the checker skips it.
- `plan-stories-skill`: a marked story needs no rows and gets no `Design` line; the writer does not refuse it.
- `backlog-guidelines`: the guidelines describe the `No design` mark.

## Impact

- `viewer/shared/skill-support/design-index.ts`, generated copies under `toolkit/skills/*/lib/`.
- `toolkit/skills/jois-story-design/` and `toolkit/skills/jois-story-plan/` (`SKILL.md`, `check-design-index.mjs`, `write-diagram.mjs`), generated `references/`.
- Tests in `viewer/test/shared/` and `toolkit/tests/story/`; wiki pages for the story skills.
