# Design

## Context

See proposal.md for the motivation. What shapes the approach today:

- `design-status.ts` is a pure module: `designStates(rows, stories)` gives one entry per story that has rows or the `noDesign` mark, keyed by the story's code. `useDesignIndex.ts` reads the file, and `BacklogTool.tsx` calls its `reload` from `refreshAll`, which runs on tab focus and on Reload.
- `story.frozen` is already on each story. Nothing in the portal reads a slice: the file API reaches four kinds of file, and `backlog-folder-layout` forbids it to reach `slices/`.
- A slice's `source.json` lists its stories as `{ id, title, hash, epic, feature }`. Archive keeps it beside `ARCHIVED.md`. A restored or replanned slice holds `ARCHIVED.md` and its working files again, so `ARCHIVED.md` alone does not mean finished. The commands already call a slice "reduced" when it has `ARCHIVED.md` and no `tasks.md`.
- `viewer/` cannot import `toolkit/` (zone rule), so `slice-folders.mjs` cannot be reused.

The look is drawn on the canvas "Toolbox Viewer Pages" (`toolbox-viewer-pages` in the git-ignored `designs.json`), page "Backlog portal":

| Artboard | Shows |
| --- | --- |
| `stories-table-design-states-desktop`, `-mobile` | the column with all six statuses |
| `stories-table-design-tooltip-desktop`, `-mobile` | Design in progress tooltip with the old title |
| `stories-table-design-not-needed-tooltip-desktop`, `-mobile` | No design needed tooltip |
| `stories-table-planned-tooltip-desktop`, `-mobile` | Planned tooltip |
| `stories-table-design-error-desktop`, `-mobile` | `design-index.csv` cannot be read |
| `stories-table-status-filter-open-desktop`, `-mobile` | the filter list open |
| `stories-table-status-filtered-desktop`, `-mobile` | two statuses ticked |
| `stories-table-no-match-desktop`, `-mobile` | no story matches |
| `backlog-stories-default-desktop`, `-mobile`, `backlog-stories-selected-desktop` | the whole tab |

## Goals / Non-Goals

**Goals:**

- One place works out a status, as a pure function the tests can call.
- The server exposes the least it can about slices.

**Non-Goals:**

- Knowing how far a planned slice has been built. Ticked tasks are often on another branch, so the answer would be wrong.
- Reading slices from other branches. Built means archived in the data folder that the viewer serves, so a story reads Built there only once that checkout has the archive commit.
- Changing the size of the table's title links and tick boxes on a phone. A review of the artboards raised it; it is not part of the status.

## Decisions

### D1: A route of its own, `GET /api/built-stories/<backlog>`

It answers `{ stories: [{ id, title }], unreadable: [<slice>] }` (`BuiltStoriesReply` in `viewer/shared/types.ts`). `stories` are those listed by a finished slice and by no unfinished one. `unreadable` names finished slices whose `source.json` cannot be read or parsed or has no list of stories.

- The name goes through `validateBacklogName`, and a backlog with no `user-stories.csv` answers 404, as the file API does. Any method but GET answers 405. The handler is matched in `handleApi` before the kinds.
- The slice logic is in a new `viewer/backend/storage/built-stories.ts`, built on `slicesDir`, so it is tested without a server.
- *Alternative: make `slices` a kind of the file API.* It would open slice files to reads and writes, which `backlog-folder-layout` forbids, and the browser would need one request per slice.
- *Alternative: have archive write a `Built` column into the backlog.* It copies a fact the folders already hold, needs a change to the archive command, and is wrong after a restore.

### D2: Finished means `ARCHIVED.md` and no `tasks.md`

The reader lists `slices/*` (without `archived`) and `slices/archived/*`, and applies the same rule in both places, so the folder never decides. A folder with none of `source.json`, `tasks.md` and `ARCHIVED.md` is a leftover of a git pull and is ignored. A slice with a folder in both places is read as two slices: if either is unfinished, its stories stay Planned, which is the safe answer.

An unfinished slice whose `source.json` cannot be read is ignored without a message, because it can only keep a story at Planned. A missing `slices` folder is an empty answer. Any other failure to list the folder is an error of the route.

### D3: A built story matches by ID and title, and must be frozen

A frozen story keeps its ID and its title in the portal, so both match in normal use. The title guards against a slice archived before stories were frozen, whose old ID may now name another story. Titles are compared with `sameTitle` from `viewer/shared/backlog/story-ref.ts`. A mismatch shows Planned.

### D4: `story-status.ts` replaces `design-status.ts`

`storyStatuses({ stories, rows, designReadable, built })` returns a map from `story.id`, the in-memory number, to `{ status, tooltip data }`. The code cannot be the key, because a story without an Epic has none and still needs Not started. A story whose status cannot be known has no entry, so its cell is blank.

It keeps `buildDesignIndex`, `compareIndex` and `checkCoverage` as the only judges of a design, so the viewer and the design skill still agree. The two reasons for Design in progress stay apart in the entry, because the tooltip differs. A changed story shows its changes and not its gaps, as today: the gaps may no longer matter once the design is redone.

`useDesignIndex` returns whether the last read failed through its `error`, which gives `designReadable`. While a first read is running, the rows are empty, so stories could flash as Not started. The hook therefore also returns `loaded`, and the cells stay blank until both reads have answered. A later refresh keeps the earlier answer on screen.

### D5: The filter is a small component of the stories feature

`StatusFilter.tsx` is a button with `aria-expanded` and `aria-controls`, and a panel with a `fieldset` of native check boxes. Native boxes give keyboard and screen-reader behaviour for free. It closes on Escape, on a pointer press outside and on focus leaving. It stays in the feature because nothing else uses it.

- *Alternative: `<select multiple>`.* It takes a tall box or needs Ctrl to pick two, and cannot show the icons.

`Filter` in `story-table.ts` gets `status: readonly StoryStatus[]`. `filterStories` takes the status of a story through a function, as `sortStories` does. While the design index cannot be read, the three statuses it decides are left out of the filter before it runs, and the ticks are kept, so they apply again later. Ticked rows that the filter hides are handled by `visibleChecked`, as for the other filters.

### D6: Colours come from the present tokens

| Status | Icon | Token |
| --- | --- | --- |
| Not started | ○ | `--muted` |
| Design in progress | ◐ | `--text` |
| Design complete | ✓ | `--ok` |
| No design needed | ⊘ | `--ok` |
| Planned | ◆ | `--ok` |
| Built | ● | `--muted` |

In the light theme `--ok` is below 4.5:1 on the tinted rows (hovered, ticked and missing fields). On those rows the word takes `--text` and the icon stays green. The read-error message keeps the `warning` style. The row colours of stories with missing fields do not change.

### D7: Sizes

The column is 176px, wide enough for "Design in progress" and "No design needed" with an icon. `TABLE_MIN_WIDTH` and the same number in `backlog.css` go from 1072 to 1120. The tooltip is at most 280px wide at every width, and stays the present popover in the browser's top layer. On a phone the search box, the three filters, the clear button and the status in the table are at least 44px tall, and the Status filter takes its own line. The empty state's clear button is 44px tall there too.

## Risks / Trade-offs

- [The viewer serves a checkout without the archive commit, so a built story reads Planned] → The user guide says that Built follows the data folder the viewer serves.
- [A backlog with many slices makes a slow answer on each tab focus] → The reader opens only small files (`source.json`) and checks two names per folder. It runs once per focus, for one backlog.
- [`source.json` is written by the toolkit, so its shape could change] → The reader needs only `stories[].id` and `stories[].title`, checks both, and names a slice it cannot read instead of failing.
- [Users know the old words] → The guide lists the old names beside the new ones once.

## Migration Plan

No data changes. After the merge the frontend is built again with `npm run build`. Going back is a revert.
