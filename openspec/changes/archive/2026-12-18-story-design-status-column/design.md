# Design

## Context

See proposal.md for why. The pieces this change needs already exist:

- `viewer/backend/server.ts` serves `design-index` as a file kind, and a missing file of a backlog that exists reads as empty text.
- `viewer/frontend/src/shared/api/files.ts` has `createFileStore(kind)`, which `useMigrateFlow.ts` already uses for `design-index`.
- `viewer/shared/design/design-index-csv.ts` parses the file (`parseDesignIndexCsv`) and throws an `IndexError` that names the row and column at fault.
- `viewer/shared/skill-support/design-index.ts` holds the checks the design skill runs: `buildDesignIndex`, `compareIndex` (changed, missing and new stories) and `checkCoverage` (criteria with no artboard, failure criteria with no error-state artboard). All are pure.
- `BacklogTool.tsx` re-reads the backlog, review, proposals and lexicon on tab focus through `refreshAll`.
- The Stories table's columns are listed in `storiesColumns.ts`, and its sort is `sortStories` in `story-table.ts`, keyed by `SORT_KEYS`.

The design skill writes index rows at "go to review" and after each review round, not during its checkpoint passes. A story can therefore show "Designed" while its review rounds are still running. The user accepted this meaning of "complete".

## Goals / Non-Goals

**Goals:**

- Give each story its design state using only the existing checks, so the viewer and the design skill agree on what "out of date" and "gaps" mean.
- Keep the state live: an edit in the Editor tab changes the state at once, before it is saved.

**Non-Goals:**

- Reading `designs.json`, so there is no canvas link and no "in a designed scope but not drawn" state.
- Any change to the backend, the API, the data files or the shared modules.
- A Design state for proposed stories, or in the Editor list, the story form or the Graph.

## Decisions

### One pure function turns rows and stories into states

A new module `viewer/frontend/src/tools/backlog/features/stories/design-status.ts` exports `designStates(rows, stories)`. It returns a map from story ID to `{ state, removed, added, retitled, gaps }`, where `state` is `'designed' | 'outdated' | 'gaps'`. A story with no rows has no entry. The function calls `buildDesignIndex(rows)`, then `compareIndex(index, stories, [])` and `checkCoverage(index)`. A story listed in `changed` is out of date. A story with a problem in `noArtboard` or `noErrorArtboard` has gaps. Any other indexed story is designed.

Passing an empty `designs` list to `compareIndex` turns off its "new" stories, which need `designs.json`. Its "missing" list (rows for story IDs not in the backlog) is ignored, because those rows have no table row to show them on.

The module lives in the Stories feature and not in `viewer/shared/`, because only this tab uses it. Putting it in `viewer/shared/skill-support/` would also make `sync-skill-logic.ts` consider it for the skills, and no skill needs it. Writing new comparison logic in the frontend was rejected, because two copies of "what is out of date" would drift apart.

### The index is read by a hook the backlog tool owns

A hook `useDesignIndex(current)` in the same feature folder reads the open backlog's file through `createFileStore('design-index')` and parses it with `parseDesignIndexCsv`. It returns `{ rows, error }`, where `error` is the message of a failed read or parse (with the file name) and `rows` is empty in that case. It reads again when `current` changes and when its `reload` is called. `BacklogTool.tsx` calls the hook, adds its `reload` to `refreshAll`, and passes `rows` and `error` to `StoriesTab`.

The backlog tool owns the hook because it already owns tab-focus refresh. A focus listener inside `StoriesTab` was rejected, because it would repeat that logic and the tab stays mounted while hidden.

### States are computed from the live stories

`StoriesTab` computes `designStates(rows, stories)` in a `useMemo`, from the stories in memory and not the saved file. An edit to a criterion therefore shows "Out of date" as soon as the user switches tabs. Comparing against the saved file was rejected, because the table already shows unsaved edits everywhere else.

### The cell shows a word, with the reasons in a tooltip

The Design column is fixed width, added last in `COLUMNS`. Its cell shows the word ("Designed", "Out of date", "Gaps") with an icon, so the state does not rest on colour alone, as the portal's accessibility spec asks. The tooltip content is built by a pure helper `designTooltip(entry)` in `design-status.ts`, so it can be tested. It returns `{ summary, sections, next }`: a summary sentence, a heading with a list of criteria for each group of affected criteria, and the next step.

The tooltip is a popover of its own (`popover="manual"`, with `role="tooltip"` and linked from the cell by `aria-describedby`), placed with fixed coordinates next to the mark. It opens on hover and on keyboard focus, and closes on blur, Escape and when the pointer leaves. It stays open for a short delay after the pointer leaves the mark, so the pointer can move into it to read or select a long criterion. The Design cell sets an empty `title`, so it does not also show the row's native completeness title.

The first build used the completeness indicator's mechanism, the native `title` attribute. A browser check showed that browsers do not show a `title` on keyboard focus, so keyboard users could not read the tooltip, and the review replaced it with the popover. A child positioned inside the cell was rejected, because the table cells clip their content (`overflow: hidden`). The popover renders in the top layer, so it escapes that clipping.

### Sorting uses a rank passed into the existing sort

`sortStories` gains an optional fourth argument, a function that gives the sort value of a key the story does not hold. For `design` it returns `'1'` for Out of date, `'2'` for Gaps, `'3'` for Designed and `''` for none, and the existing comparator then puts blanks last in both directions. `design` is added to `SORT_KEYS`. A separate sort path for one column was rejected as more code for the same result.

### A read failure is one message, not a broken tab

A parse error shows one note above the table, using the tab's existing message style, and every Design cell stays blank. Throwing would break the whole tab over one bad row, and dropping the error silently would hide a broken file from the user.

### The canvas is drawn from the built page, after review

This change was planned without artboards, so the `ui-reviewer` agent gets none. It checks the built page against the UI design principles checklist and the spec's scenarios instead. Only after it passes does the `ui-designer` agent draw the column on the viewer's pages canvas, so the canvas shows what was built and reviewed, not a guess made before the code. Drawing artboards first and building from them was rejected, because it adds a design run before a small, read-only column.

The agent is dispatched directly and not through `jois-design`'s full loop, because there is nothing left to decide: the reviewed page is the brief. The repo has no `designs.json`, so this change sets it up with `jois-design`'s own scripts: `ensure-ignored.mjs` adds `/designs.json` to `.gitignore` before the first write, and `write-design-pointer.mjs` records the design system and the pages canvas. Reusing those scripts keeps one way of writing the file, and its git-ignore guard means no claude.ai link enters a tracked file. The main session runs this step itself and not the task-applier, because it asks the user which artifacts to use and needs the Artifact tool. A canvas the user asks to create exists only after the designer's first publish, so it is recorded then, as `jois-design` does.

## Risks / Trade-offs

- [The canvas update publishes to a real claude.ai artifact during apply] → It is the user's own private canvas, the user chose it, and the agent keeps every other artboard as it is.

- [A story shows "Designed" while its review rounds are still running] → The proposal states that "Designed" means the index is complete and matches the story, not that the user signed it off.
- [A designed scope's undrawn stories show blank, like stories never meant to be designed] → Accepted for now. A later change could expose a safe summary of `designs.json` (scopes only, no links) if this matters.
- [Criterion texts are compared exactly after trimming, so a whitespace-only or punctuation edit shows "Out of date"] → This is the same rule the design skill uses, so the viewer and the skill agree. The design skill's update-index mode fixes it with no redraw.
- [A large index is parsed on every backlog open and tab focus] → The file has one row per criterion of the designed stories, so it stays small. No caching is added.
