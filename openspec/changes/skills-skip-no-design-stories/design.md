# Design

## Context

See proposal.md. A story with an open clarification is already left out of a design and reported by Title (`story-changes.md` section 1). The mark is handled the same way, with one difference: a clarification also blocks the freeze, and the mark does not.

## Goals / Non-Goals

**Goals:** make the skills behave as the viewer tooltips say: the design skills skip a marked story and ignore its rows.

**Non-Goals:** an override flag; changing the viewer; planning marked stories differently apart from the missing `Design` line.

## Decisions

**Skip, not report.** `compareIndex` and `checkCoverage` treat a marked story as absent: no `new`, no `changed`, no gaps. Alternative: report rows of a marked story as stale. Rejected, because the viewer tooltip says its rows are ignored. `missing` stays, because an ID the backlog lacks is a different problem.

**`checkCoverage` takes the backlog stories as an optional second argument.** The index alone does not know the mark. The viewer passes nothing, because `designStates` already skips marked stories.

**Writer filters the scope.** `resolveDesign` works on the unmarked stories of the slice's scope. A marked story then needs no rows and its rows are dropped, and a `Design` line on its task fails the existing "not an artboard of a criterion the task satisfies" check whenever the scope has a design. When every story in scope is marked there is no design and a stray `Design` line is not checked, as for any scope with no design.

**Report by `skipped`.** The checker lists marked stories that are in a designed scope or have rows, so `jois-story-design` can name them by Title without reading the backlog CSV itself.

## Risks / Trade-offs

- A user who ticks the box on a designed story hides its rows without deleting them. Unticking brings the old rows back, and the index is then checked again.
