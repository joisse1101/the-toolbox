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

## Deviations from the design files

- **Theme.** The boards draw the dark theme. The app has a dark theme through `prefers-color-scheme: dark` in `viewer/frontend/src/shared/style.css`, with the same tokens, so reviews compare in dark and the app is not restyled.
- **Bulk bar prefill (backlog-stories-selected-desktop).** The board shows "Set feature" prefilled with the feature the two ticked rows share. The app's bulk bar has always started empty; prefilling it is existing behaviour outside this change, so the app keeps it empty.
- **Checkbox label title.** The boards keep a native `title` on the label beside the tooltip. The app drops it so the custom tooltip is the only one, and a keyboard user gets it on focus.
- **Tooltip next-step gap.** The board's own rule `.design-tip-demo p { margin: 0 }` outranks `.tip-next { margin-top }`, so its gap would render as 0 px. The app follows the stated intent, 12 px above the "Next:" line, for every Design tooltip.
- **Phone layout.** The Stories table has a minimum width of 1072 px at every window size (the boards' width), kept in `TABLE_MIN_WIDTH` and in `backlog.css`, so a narrow window scrolls sideways to Design. The columns the user can size are scaled to fit the 540 px they share, so on a phone Epic, Feature and Title are a little narrower than the boards' 160, 160 and 220 px. The header wrap rule applies at 600 px wide and below, the breakpoint the stories search already uses.
