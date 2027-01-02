<!-- GENERATED. Do not edit this copy. -->

# Design conventions

The single statement of the rules for a **design canvas**: the design that `jois-story-design` makes for one scope (an Epic, a Feature or a story), and that later stages read. The design skill and plan cite this page and do not restate it. `jois-design` follows the same rules for a repo with no backlog. The repo holds a local pointer to the canvas (`<backlog>/designs.json`, git-ignored, section 3) and the story index (`<backlog>/design-index.csv`, section 1), see [the file table](plans-files.md). It holds no artboard, except the screens of a slice (end of section 3).

A canvas is a **FigCraft file** (`.figcraft`): FigCraft is a design app that keeps a design in one file on the user's disk. A **canvas page** is a page of that file, and an **artboard** (one screen in one state at one size) is a top-level frame on a page, whose name is the artboard's name. To **publish** is to save the file. A design run draws only in such a file. A canvas that `designs.json` links to claude.ai is an **old canvas**: it is still read, and it is never drawn on (section 3). `Main` is a cover page (end of section 1).

## 1. The story index file

The **story index** is the file `<backlog>/design-index.csv`. It has one row per acceptance criterion of each designed story, so scripts, the portal and Claude read one source, and a reworded criterion is fixed by a row edit and not by redrawing the canvas. The file is a CSV like the backlog's other files: RFC 4180, CRLF line endings, and it opens in Excel. A column the code does not know is kept when the file is read and written. Design writes it only through its writer script (`write-design-index.mjs`), which checks the rows, writes atomically and reads the file back.

The header is `Story ID,Story,Criterion,Kind,Artboards,Viewports,Canvas`.

```csv
Story ID,Story,Criterion,Kind,Artboards,Viewports,Canvas
H1-HT-0001,See my current streak,Given ... when ... then the card shows the current streak,main,streaks-card-default-desktop;streaks-card-default-mobile,desktop;mobile,habits-pages
H1-HT-0001,See my current streak,Given ... when ... then it says the name is taken,failure,streaks-card-error-desktop;streaks-card-error-mobile;streaks-name-taken-interaction,desktop;mobile,habits-pages
H1-HT-0001,See my current streak,Given ... when ... then an audit record is saved,no-screen,,desktop;mobile,habits-pages
```

### Columns

| Column | Meaning |
|---|---|
| `Story ID` | The story's ID in the backlog. With `Criterion` it is the row's key. The portal rewrites this column when a story is renumbered or deleted, and moves the rows with a story that migrates to another backlog. |
| `Story` | The story's Title, for a person reading the file. It is not a key, and a Title that no longer matches the backlog is reported as a change. |
| `Criterion` | The criterion's text verbatim, as written after its `AC<n>:` label. A row is found by this exact text. |
| `Kind` | `main`, `failure` or `no-screen` (below). |
| `Artboards` | The file stems of the artboards that show the criterion, one per screen state and viewport, and the interaction artboard when the criterion spans several states (section 2), joined by `;`. It is empty on a `no-screen` row, which must name none. On a `main` or `failure` row an empty cell is a design problem (below). |
| `Viewports` | `desktop`, `mobile` or `desktop;mobile`: the sizes drawn for this row. A page stem in `Artboards` ends in one of these; an interaction stem ends in `-interaction` instead. A design for one size only is recorded as that value on every row of the design. |
| `Canvas` | The canvas **name** (section 3), repeated on every row, never a link. A row that migrates with its story keeps the name of the canvas that holds its artboards, and the name still resolves because names are unique in the data folder. A row from before canvas names may hold a full link ("old links", section 3). |

A list column (`Artboards`, `Viewports`) joins its items with `;` and no space. A cell with a comma or a quote is wrapped in double quotes and a quote inside it is doubled, as in any CSV.

### Keys and scope

A row is keyed by its `Story ID` and the exact text of its `Criterion`, and a story's rows keep the story's criterion order. A criterion has **no stored id**, because the slice's `AC-<slice>-<name>` ids are assigned by plan later and do not exist yet. The readable position (`AC 1`, `AC 2`, ...) is the criterion's place among its story's rows.

A row does not store the scope. `designs.json` holds `{ scope, canvas }` for each designed scope, where `canvas` is a canvas name, and a row's `Canvas` joins to the canvas of that name. The scope is `{ "type": "epic", "epic": "..." }`, `{ "type": "feature", "epic": "...", "feature": "..." }` or `{ "type": "story", "epic": "...", "feature": "...", "title": "..." }`, the same fields as the `scope` of a slice's `source.json`. A story with an open clarification, and a story marked `No design` (the `No design` column of the backlog holds `Yes`), are left out of a design on purpose and have no rows. A marked story that still has rows is not checked: it is never reported as changed, new or with gaps, its rows are ignored, and its tasks carry no `Design` line. A row for an ID the backlog lacks is still reported as missing. A row whose `Canvas` is not a canvas of any scope in this backlog's `designs.json` (a migrated story) is checked for changes only, and never makes its backlog report new stories.

### The `Kind` values

`main` marks a criterion that describes what happens on the way to the goal. `failure` marks a criterion that describes what happens when something goes wrong, such as a name already taken or a rejected input. A failure criterion must point to at least one **error-state artboard**, one whose name holds `error` as its state (section 2), so the user sees the message. A `main` or `failure` criterion with an empty `Artboards` cell is a design problem.

`no-screen` marks a criterion that has nothing to draw, because the user cannot see its outcome on a screen, such as an audit record being saved. It names no artboard, and a row that names one is refused. It is never a design problem, whether the criterion is about success or failure. A missing or hard to draw screen is not a reason for the mark. A story with nothing to draw at all gets no `no-screen` rows: it uses the `No design` mark of the backlog instead (Keys and scope, above).

### `Main`, the cover page

`Main` is a **cover page** for a person who opens the file. It is an artboard on the first page, and the file opens on that page. It lists the canvas's flows and the name of each artboard, with links to them (section 2, "Links"). It lists no acceptance criterion and holds no story index as data, so a reworded criterion never needs an artboard to change. Design reads the story index from `design-index.csv`, never from `Main`.

## 2. Artboards

### Names

An artboard is named `<flow>-<screen>-<state>-<viewport>` in lowercase kebab-case, for example `signup-form-error-mobile`. The name is the frame's name in the file, and it is what the index's `artboards` lists hold (the index calls it the artboard's stem).

- `flow` is what the user does, such as `signup` or `streaks`.
- `screen` is the screen within the flow, such as `form` or `card`.
- `state` is how it looks, such as `default`, `filled` or `error`. The state of an error artboard holds `error`.
- `viewport` is `desktop` or `mobile`.

### One page per flow

The file has one page for each flow, and the artboards of a flow are top-level frames on its page, beside each other and never on top of one another. `Main` sits on the first page.

The design system, when the file has one, is the page `Design system` of the same file. It holds variables (named values, such as a colour or a spacing step) and components (parts built once, such as a button), and an artboard uses them by link and not by copy.

### Sizes

By default every screen state is drawn twice, once per viewport.

| Viewport | Artboard | Size |
|---|---|---|
| `desktop` | a frame | 1440 px wide, as tall as its content needs |
| `mobile` | a frame | 390 x 844 |

When the user asks for only one viewport, the other is not drawn and `viewports` in the index names the one that is.

### Interaction artboards

A criterion whose behaviour spans more than one screen state (a name checked when the field loses focus, then an error shown) also points to an **interaction artboard**. It is named `<flow>-<interaction>-interaction` in lowercase kebab-case, for example `signup-name-taken-interaction`, has no viewport suffix, is drawn once at desktop width and sits on its flow's page. It shows four things: the trigger, the steps as small copies of the page artboards that link to them, the rules, and the edge cases. It names story IDs and holds no criterion text, so a reworded criterion needs no change to it. Its name goes in the `Artboards` cell of each row it explains, next to the page artboards, and the index writer accepts it whatever the row's viewports are. A failure criterion still needs a page artboard with `error` in its state.

### Links

A link from one artboard to another is a prototype link: a click interaction on a layer that navigates to the target frame. Each flow's artboards link to the next one in the flow, so the flow clicks through from its first artboard to its last.

A `Design:` line of a slice's tasks names an artboard as `<canvas>#artboard-<stem>`, where `<canvas>` is the canvas name (section 3), or a full link in a line written before canvas names. For an old claude.ai canvas, `<canvas url>#artboard-<stem>` is also the link that opens the artboard. A FigCraft file has no such link: the artboard is the frame of that name.

## 3. Canvas names and `designs.json`

### The file

`<backlog>/designs.json` maps each canvas name to its file. It is **local**: git ignores it (see [the file table](plans-files.md)), because a full path holds the user's name and an old entry can hold a private link. The committed index names canvases and gives no path or link. Design writes `designs.json` only through `write-design-pointer.mjs`, one request form per call.

```json
{
  "canvases": { "habits-pages": { "title": "Habits Pages", "file": "C:/Users/<you>/Documents/Designs/personal/mock-app/habits-pages.figcraft", "designSystem": true } },
  "pages": "habits-pages",
  "designs": [ { "scope": { "type": "feature", "epic": "Habit tracking", "feature": "Streaks" }, "canvas": "habits-pages" } ]
}
```

- `canvases` maps each canvas name to its title and file.
- `file` ends in `.figcraft`. It is relative to the project root when the file is inside the project, and otherwise a full path.
- `designSystem` is optional and says whether the file holds the page `Design system`.
- `pages` names the **pages canvas**, the one shared canvas of the backlog that new scopes go to, with one page per flow.
- `designs` lists each designed scope with its canvas name.

An old file can hold a top-level `designSystem` with a title and a link. It is kept and ignored.

### Names

A canvas name is lowercase kebab-case and is unique in the data folder: the pointer writer refuses a name that another backlog's `designs.json` maps to a different file. A name never moves from one file to another. A new pages canvas is proposed as `<backlog>-pages`. Because names are unique, rows that migrate to another backlog keep their name and it resolves through the source backlog's `designs.json`.

### Resolution

A `Canvas` cell is resolved in this order: a full claude.ai link is an old canvas; a name is looked up in this backlog's `canvases`, then in the other backlogs' `canvases` of the data folder, and gives a file path (or, for an old entry, its link); a name that no `designs.json` defines, or whose file is missing, is **unresolved on this machine**, and no path is guessed. `check-design-index.mjs` prints the result in its `canvases:` section (and a `canvases` field with `--json`). An unresolved name does not change its exit code.

### Old links

A canvas entry with a `url` in place of a `file`, a scope entry `{ scope, url }`, or a `Canvas` cell holding a full link is an **old claude.ai canvas**. It is read without an error and the checker reports it as old. Design never draws on it. The `jois-figcraft-convert` skill converts the canvas to a FigCraft file, and design then records that file under the same canvas name, after the user agrees: the entry's `url` becomes a `file`, so no row of the index changes. A `tasks.md` of a slice that holds a full link is not rewritten.

### What the repo holds

The FigCraft file is the only place a design run writes an artboard to, and design never commits it. The repo holds artboard content only in a slice's `designs/` folder, which plan fills from the FigCraft file: one folder per canvas with a picture, a page and a structure for each screen, and their record `pack.json` (older slices hold copies made from a claude.ai export). It holds no other screenshot and no copy of the index. The committed files hold no path or link of the design flow.

Plan, apply and validate read a slice's screens from its packed copies, whether they come from FigCraft or from an older export. Plan packs from a copy of the FigCraft file under `.scratch/`, and opens no claude.ai canvas. Apply and validate may still read an artboard of an old canvas from claude.ai, through its link, when a slice planned earlier has no copy of it, and a file such a read saves goes under `.scratch/`.
