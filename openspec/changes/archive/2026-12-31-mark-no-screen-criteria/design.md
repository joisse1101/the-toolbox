# Design

## Context

`design-index.csv` is parsed in one place, `viewer/shared/design/design-index-csv.ts`, and its gaps are worked out in one place, `checkCoverage` in `viewer/shared/skill-support/design-index.ts`. The portal imports both. The story skills use generated copies that `viewer/scripts/sync-skill-logic.ts` writes. The writer `write-design-index.mjs` belongs to the design skill and has its own list of kinds. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**

- One rule for what a gap is, shared by the portal, the checker and the change that builds on this one.
- No migration of existing files.

**Non-Goals:**

- No control in the portal that sets the mark. The viewer never writes `design-index.csv`.
- No change to plan or to the freeze. `block-freeze-on-design-gaps` does that.
- No change to the `ui-designer` agent.

## Decisions

### The mark is a value of `Kind`

`Kind` becomes `main`, `failure` or `no-screen`. The alternative was a new column. `readHeader` requires every known column, so a new one would need an optional-column rule, and it would allow contradictory rows. `main` and `failure` decide only which artboards a row needs, so a row that needs none loses nothing by not having either.

### A marked row with an artboard is an error

`parseDesignIndexCsv` throws an `IndexError` on the `Artboards` column, and the writer refuses the request. Ignoring the artboards would hide a hand edit that changed only half of the row.

### The mark is proposed before drawing

In a full design run the skill proposes marks with the scope question of "Stories that are not ready", where it already lists each story's criteria. Confirmed criteria are left out of the designer's criterion keys and named with the stories the designer draws nothing for, so the agent still reports only `main` and `failure`. The skill adds the `no-screen` rows itself when it writes the index, in the story's criterion order.

### Update mode takes unchanged stories too

Today update mode works on changed stories. It also takes the gaps of the checker's report as candidates, and the existing "Update the story index?" question covers the marks. The writer replaces all rows of a story it is given, so the skill sends all rows of that story with the one `kind` changed. A frozen story is accepted only when its text matches its rows. The writer needs no rule for this, because it already accepts a frozen story.

## Risks / Trade-offs

- [An older installed skill refuses a file that holds `no-screen`] → The change's PR and the wiki say to reinstall the design and plan skills together.
- [The mark is used to silence a real gap] → The skill proposes it only when the outcome is not visible on a screen, gives the reason, and the user confirms each one.
