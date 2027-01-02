# Design

## Context

See proposal.md for the reason. The export reader in `toolkit/skills/jois-story-plan/canvas-export/` already reads the zip, serves a pack on this computer with outside addresses blocked, and opens it with `playwright-cli`.

### What was tested on FigCraft 0.21.0 (2026-12-31)

- `figcraft-cli run <script.json> --out <file>.figcraft` builds a file from a JSON list of `{command, params}` with no window. `page.add` and one `node.create` with nested `children` gave a page, a frame, a text and a rectangle in about 2 seconds. `--in <file>` adds to an existing file.
- `--out <file>.json` writes the same document as readable JSON.
- `figcraft-cli export <file> --page <name> --node <name> --out <x>.png` writes one frame as a picture.
- `figcraft-cli mcp --headless` needs both `--automation-read-root` and `--automation-write-root`, and offers 27 tools.
- Its command list has `variable.import` (design tokens in the DTCG format), `component.create`, `image.place`, `node.set` with automatic layout, and `inspect.compare`, which compares a frame with a picture and lists layers that differ by position, colour or content.

### What is assumed or unchecked

- Unchecked: how close FigCraft's text widths are to the browser's. This is the largest risk.
- Unchecked: whether `inspect.compare` gives useful results on a real screen, and how prototype links are made by command.
- Unchecked: the speed on a file of 494 frames.
- Assumed: the claude.ai `tokens.json` is not in the DTCG format, so the converter translates it.

## Goals / Non-Goals

**Goals:**

- A repeatable conversion that costs no model tokens.
- An honest report, because it decides whether the next two changes start.

**Non-Goals:**

- Changing a design skill or agent.
- Guessing a link. A part whose source names no component or token stays plain, and the report counts it.
- Keeping a converted file in step with later edits on claude.ai.

## Decisions

### D1. Read the drawn page, not the source

A page script walks each screen after it has settled and returns a tree: box, computed style, text lines, images and inline SVG. Translating the source was rejected, because values, lists and components appear only when the screen's own script runs.

Changed after the trial:

- The layers follow the browser's paint order, so a node may be reordered or taken out of its wrapper, and a row or column whose items cover later ones gets no automatic layout.
- Sides of a rounded box that one stroke cannot draw become filled paths that follow the corners. Dashed, dotted and collapsed table borders stay straight bars.
- What the browser draws in a form control by itself, such as a check mark or a calendar icon, is drawn by the converter.

### D2. Build with command scripts, not with MCP calls

The tree becomes a script for `figcraft-cli run`. It needs no model and gives the same result each time. Writing FigCraft's own JSON document directly was rejected, because that format can change with each version, while commands are documented.

### D3. Text is measured by line

For each text block the page script records the lines the browser shows, with their boxes. The converter makes one text layer at the measured box. When FigCraft wraps it differently, the converter sets the browser's line breaks. When a font is missing on the computer, the report names it.

### D4. Automatic layout only when it proves itself

A flex row or column is first written as an automatic layout. The converter reads the resulting positions back, and rewrites the container with fixed positions when an item is more than 1 px off. Keeping all layouts automatic was rejected because one drift moves everything below it.

### D5. The comparison has two parts

Texts are compared as lists, which needs no picture. Positions, colours and content come from `inspect.compare` with a browser picture at the same size and one device pixel per CSS pixel. A colour difference alone is reported and does not make a screen poor, because text edges are drawn differently.

Changed after the trial: the converter measures each layer's place itself, and `inspect.compare` judges a move only for layers that were not measured, because it matched repeated text to other places. It also checks drawn details, form controls, which layer lies on top and turned drawings.

### D6. Conversion in batches

Screens are read a few at a time, and each batch is added to a working file with `--in`. A state file beside the output records the zip's hash and the finished screens. If adding to a growing file proves slow, the batch script holds one canvas page each. Work runs a few screens at once at most, so the computer stays usable.

### D7. Its own skill, with the export code reused

`toolkit/skills/jois-figcraft-convert/` holds `convert.mjs`, `connect.mjs` and their modules. It loads the zip, server and browser modules from the sibling `../jois-story-plan/canvas-export/`, and says to install that skill when it is missing. A copy was rejected because two readers would drift apart.

### D8. Access in the connection

The entry is `figcraft-cli mcp --headless` with the same folder for reading and writing. Headless means a skill works the same with the app open or closed; an open window reloads after a save. `connect.mjs --folder <dir>` previews, `--write` runs `claude mcp add --scope user`, and `--check` tests. Tests use a stand-in for the `claude` command and never the real one.

### D9. The trial and its bar

The order is made-up screens, this repo's canvas, the large real canvas. A step passes when no screen is `poor` or `not checked` after the fixes of that step. Fixes improve the converter for all screens; none names a single screen, and the bar is not lowered. A step that still fails is reported as blocked, with its report.

The real names and the paths of the canvas and design system zips are in the git-ignored `.scratch/figcraft-trial/README.md`. When a zip is missing, the task is blocked and names the folder it needs.

### D10. The design system comes over whole

Two real design systems were looked at on 2026-12-31. Both hold `tokens.json` (named groups, with themes and references written as `{name}`), `tokens.css`, `components/bundle.css`, one `preview.html` and one `README.md` for each component, a `README.md` for the whole and a `manifest.json` that lists the components. One also draws its previews with React and a `bundle.js`. A preview links neither its styles nor its scripts, because claude.ai adds them.

- The converter adds the styles, `bundle.js` and, from the canvas export's `_runtime/`, React to a preview before it opens it. When a preview needs React and no canvas export is given, the report says so.
- When the system's script draws the component, an example is what one of its mounts drew, whole and wherever it stands in the preview; captions, headings and other components beside it are none. Else an example is a direct part of the preview's row or stack. When the parts cannot be told apart, the whole preview becomes one component and the report says so.
- The variant name comes from the example's settings, class or label, with a number when two are the same.
- READMEs become FigCraft document layers, which its `design_documents` tool reads.

Turning only the tokens and one picture for each component over was rejected, because the user wants the design artifacts whole and the designer agent needs the rules.

### D11. Screens are linked to the design system

The user wants a change of a component or a token to show on every screen. The sources allow it. In the large real canvas 460 of 493 screens mount components by name (`component-from-global-scope`), 8,174 times over 18 kinds, every one known to its design system, and about 36,700 values name a token. This repo's canvas mounts none: it uses the design system's classes, and about 3,200 values name a token.

- The page script records for each element the component and settings of the mount it came from, and for each style the token its source names. The browser's computed value alone does not tell the token, so the script reads the matching style rules.
- The design system is converted first, then the screens, so that every component exists before its instances.
- Texts and icons that differ between uses become component properties, and an instance sets them.
- A component inside another one, such as an icon in a button, stays an instance inside it.
- For class-only design systems a use counts only when its element and classes match one component's preview and no other. When a preview only wraps the element that carries the component's name as a class, a use must hold that element too, so a plain card is not taken for an empty state drawn in a card. The name may follow the prefix that most class names of the system carry, and a component that the system's script draws is never told by classes, only by what drew the element.
- After an instance is placed it goes through the same comparison as everything else. Looks come first: a use that would miss the bar stays plain.

Matching by looks was rejected, because two components can look the same and a wrong link would spread a later change to the wrong place.

## Risks / Trade-offs

- [Instances and many variants make the file slow] → the trial notes size and time, and settings that change only a text or an icon make no variant.
- [Text widths differ, so lines wrap differently] → D3, and the count of wrapped lines is part of the bar.
- [The export of a real canvas is not on disk when its task starts] → the task stops as blocked and the run can be resumed.
- [FigCraft is in alpha and a new version may behave differently] → the tested version is in one constant, and a different one gives a warning.
- [A real design reaches git] → output goes to `.scratch/` only, and tracked files hold counts and problem kinds, never screen names or content of the large canvas.
- [The entry lets every project reach one wide folder] → the user chose this; the setup refuses the home folder and a drive root.
