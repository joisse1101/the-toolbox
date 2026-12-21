# Design

## Context

See proposal.md for the motivation. `Frozen` is the model for a flag column: a recognised column in `COLUMNS`, read as `Yes` or empty, written back on save, added to a file that lacks it. The Design state comes from `designStates`, which builds one entry per story that has index rows. The Editor's `StoryForm` is shared with the Proposed tab, whose `onBench` handler is for the Benched toggle only.

## Goals / Non-Goals

**Goals:** a stored, additive mark; the Not needed state in the Stories table; a checkbox in the Editor; the layouts of the design files (`.scratch/design-not-needed-design/`).

**Non-Goals:** changing any skill's behaviour; a mark on proposed stories; a bulk control for the mark.

## Decisions

**Storage.** A new optional column named `No design`, value `Yes` or empty, written only for a marked story, and `noDesign: boolean` on `Story`. It is added to `COLUMNS` so older files gain it on load and save like the other columns. Alternative: reuse `Notes` text, rejected because skills could not read it reliably. Proposals files load through the same code, so they gain the column too, which stays empty; the Proposed tab does not show it.

**Frozen stories.** The mark is kept when a story is frozen. The checkbox is disabled on a frozen story but shows the saved value. The edit reducer already refuses edits to a frozen story.

**Fourth state.** `DesignState` gains `notNeeded`. `designStates` adds an entry for every marked story, overriding any rows, and builds it before the index is read, so an unreadable index still gives Not needed. Rank: outdated 1, gaps 2, designed 3, notNeeded 4, blank empty. The tooltip says the story needs no design and ends "Next: plan the story with jois-story-plan."

**Editor handler.** `StoryForm` gets its own optional handler for the toggle, passed by `EditorTab` through the existing edit action (`d.noDesign = on`). `StoryHeader` shows the checkbox when that handler is given. Alternative: reuse `onBench`, rejected because it means Benched.

**Phone.** The Stories table keeps all columns and its wrapper scrolls sideways; the Editor header controls wrap. The 240 px tooltip and the muted colour are new CSS, written from the design files.

## Risks / Trade-offs

- A column added to every backlog file changes the file on the next save → the same additive behaviour as `Frozen`; tests cover older files.
- The checkbox tooltip says the design skills skip a marked story, which change B delivers → the wording follows the design file; reported as an open decision.
