<!-- GENERATED. Do not edit this copy. -->

# Design conventions

The single statement of the rules for a **design canvas**: the Claude Design canvas that `jois-story-design` makes for one scope (an Epic, a Feature or a story), and that `jois-story-plan`, apply and validate read. The design skill and plan cite this page and do not restate it. The canvas lives on claude.ai. The repo holds a local pointer to it (`<backlog>/designs.json`, git-ignored, section 3) and the story index (`<backlog>/design-index.csv`, section 1), see [the file table](plans-files.md). It holds no artboard, except the screens of a slice (end of section 3).

A canvas is a set of files. `project/canvas.json` lists the artboards and their pages, and each artboard (one screen in one state at one size) is one file, `project/<name>.dc.html`. The first artboard in `order` opens first. `Main` is always that first artboard, and it is a cover page (end of section 1).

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

`project/Main.dc.html` is a **cover page** for a person who opens the canvas. It lists the canvas's flows and the name of each artboard, with `<a href="<stem>.dc.html">` links to them. It lists no acceptance criterion and holds no story index as data, so a reworded criterion never needs an artboard to change. Design reads the story index from `design-index.csv`, never from `Main`.

A canvas made before the index moved to the file keeps its old `Main` (a `const index = { ... };` object in `renderVals()`) until the next design run on its scope. That run reads the old index out of `Main` once, writes its rows to `design-index.csv`, and replaces `Main` with the cover page.

## 2. Artboards

### Names

An artboard is named `<flow>-<screen>-<state>-<viewport>` in lowercase kebab-case, for example `signup-form-error-mobile`. The name is also the file stem (`signup-form-error-mobile.dc.html`) and what the index's `artboards` lists hold.

- `flow` is what the user does, such as `signup` or `streaks`.
- `screen` is the screen within the flow, such as `form` or `card`.
- `state` is how it looks, such as `default`, `filled` or `error`. The state of an error artboard holds `error`.
- `viewport` is `desktop` or `mobile`.

### One page per flow

The canvas has one page in `canvas.json` for each flow, and the artboards of a flow sit on its page. `Main` sits on the first page.

### Sizes

By default every screen state is drawn twice, once per viewport. These are the Design type's own sizes for a page and a phone.

| Viewport | Artboard | Size |
|---|---|---|
| `desktop` | a fluid page, `expand: "fill"` | 1440 px wide |
| `mobile` | a fixed frame | 390 x 844 |

When the user asks for only one viewport, the other is not drawn and `viewports` in the index names the one that is.

### Interaction artboards

A criterion whose behaviour spans more than one screen state (a name checked when the field loses focus, then an error shown) also points to an **interaction artboard**. It is named `<flow>-<interaction>-interaction` in lowercase kebab-case, for example `signup-name-taken-interaction`, has no viewport suffix, is drawn once at desktop width and sits on its flow's canvas page. It shows four things: the trigger, the steps as small copies of the page artboards that link to them (`<a href="<stem>.dc.html">`), the rules, and the edge cases. It names story IDs and holds no criterion text, so a reworded criterion needs no change to it. Its stem goes in the `Artboards` cell of each row it explains, next to the page stems, and the index writer accepts it whatever the row's viewports are. A failure criterion still needs a page artboard with `error` in its state.

### Links

A link from one artboard to another names the target's file, `<a href="<stem>.dc.html">`. A link that starts with `#` only scrolls inside the artboard it is in, so it cannot reach another artboard. Each flow's artboards link to the next one in the flow, so the flow plays from `#play-<stem>` of its first artboard.

From outside the canvas, an artboard's link is `<canvas url>#artboard-<stem>`. That full form is what the `Design:` lines of a slice's tasks carry.

## 3. Canvas names and `designs.json`

### The file

`<backlog>/designs.json` is the one file of the flow that holds an artifact link. It is **local**: git ignores it (see [the file table](plans-files.md)), and the committed index names canvases instead of linking them. Design writes it only through `write-design-pointer.mjs`, one request form per call.

```json
{
  "designSystem": { "title": "The Log", "url": "https://claude.ai/artifact/<id>" },
  "canvases": { "habits-pages": { "title": "Habits Pages", "url": "https://claude.ai/artifact/<id>" } },
  "pages": "habits-pages",
  "designs": [ { "scope": { "type": "feature", "epic": "Habit tracking", "feature": "Streaks" }, "canvas": "habits-pages" } ]
}
```

- `designSystem` is the Design System artifact whose tokens and components design uses.
- `canvases` maps each canvas name to its title and link.
- `pages` names the **pages canvas**, the one shared canvas of the backlog that new scopes go to, with one canvas page per flow.
- `designs` lists each designed scope with its canvas name.

### Names

A canvas name is lowercase kebab-case and is unique in the data folder: the pointer writer refuses a name that another backlog's `designs.json` maps to a different link. A new pages canvas is proposed as `<backlog>-pages`. Because names are unique, rows that migrate to another backlog keep their name and it resolves through the source backlog's `designs.json`.

### Resolution

A `Canvas` cell is resolved in this order: a full claude.ai link is that link; a name is looked up in this backlog's `canvases`, then in the other backlogs' `canvases` of the data folder; a name no file defines is **unresolved on this machine**, and no link is guessed. `check-design-index.mjs` prints the result in its `canvases:` section (and a `canvases` field with `--json`). An unresolved name does not change its exit code.

### Old links

A scope entry `{ scope, url }` in `designs.json`, or a `Canvas` cell holding a full link, from before canvas names, is still read as that canvas, and the checker marks it `(old link)`. Design offers once to convert it: it records a name for the link and rewrites the rows that hold the link with `{ "renameCanvas": { "from": "<link>", "to": "<name>" } }`. It writes only after the user agrees. A `tasks.md` of a slice that already holds a full link keeps working and is not rewritten.

### What the repo holds

The repo holds artboard content only in a slice's `designs/` folder: one folder per canvas with the screens plan packed from the canvas export and their record `pack.json` (older slices hold bundled copies directly in `designs/`). It holds no screenshot and no copy of the index. `designs.json` holds the design system, the canvas names with their links, and each scope's canvas name; the committed files hold no link of the design flow. A stage that needs a packed screen reads the pack. A stage that needs an artboard with no copy reads it from the canvas, through the link the checker resolved, and a file such a read saves goes under `.scratch/`.
