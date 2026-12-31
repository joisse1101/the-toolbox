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
- Replacing the drawn parts of a screen with instances of the design system's components. The components are there for new screens; layers of a converted screen that carry a component's class get its name.
- Keeping a converted file in step with later edits on claude.ai.

## Decisions

### D1. Read the drawn page, not the source

A page script walks each screen after it has settled and returns a tree: box, computed style, text lines, images and inline SVG. Translating the source was rejected, because values, lists and components appear only when the screen's own script runs.

### D2. Build with command scripts, not with MCP calls

The tree becomes a script for `figcraft-cli run`. It needs no model and gives the same result each time. Writing FigCraft's own JSON document directly was rejected, because that format can change with each version, while commands are documented.

### D3. Text is measured by line

For each text block the page script records the lines the browser shows, with their boxes. The converter makes one text layer at the measured box. When FigCraft wraps it differently, the converter sets the browser's line breaks. When a font is missing on the computer, the report names it.

### D4. Automatic layout only when it proves itself

A flex row or column is first written as an automatic layout. The converter reads the resulting positions back, and rewrites the container with fixed positions when an item is more than 1 px off. Keeping all layouts automatic was rejected because one drift moves everything below it.

### D5. The comparison has two parts

Texts are compared as lists, which needs no picture. Positions, colours and content come from `inspect.compare` with a browser picture at the same size and one device pixel per CSS pixel. A colour difference alone is reported and does not make a screen poor, because text edges are drawn differently.

### D6. Conversion in batches

Screens are read a few at a time, and each batch is added to a working file with `--in`. A state file beside the output records the zip's hash and the finished screens. If adding to a growing file proves slow, the batch script holds one canvas page each. Work runs a few screens at once at most, so the computer stays usable.

### D7. Its own skill, with the export code reused

`toolkit/skills/jois-figcraft-convert/` holds `convert.mjs`, `connect.mjs` and their modules. It loads the zip, server and browser modules from the sibling `../jois-story-plan/canvas-export/`, and says to install that skill when it is missing. A copy was rejected because two readers would drift apart.

### D8. Access in the connection

The entry is `figcraft-cli mcp --headless` with the same folder for reading and writing. Headless means a skill works the same with the app open or closed; an open window reloads after a save. `connect.mjs --folder <dir>` previews, `--write` runs `claude mcp add --scope user`, and `--check` tests. Tests use a stand-in for the `claude` command and never the real one.

### D9. The trial and its bar

The order is made-up screens, this repo's canvas, the large real canvas. A step passes when no screen is `poor` or `not checked` after the fixes of that step. Fixes improve the converter for all screens; none names a single screen, and the bar is not lowered. A step that still fails is reported as blocked, with its report.

The real names, export folders and design system slugs are in the git-ignored `.scratch/figcraft-trial/README.md`. Design system files are read with `mcp__claude-artifacts__read_file` into `.scratch/figcraft-trial/`. When an export zip is missing, the task is blocked and names the folder it needs.

## Risks / Trade-offs

- [Text widths differ, so lines wrap differently] → D3, and the count of wrapped lines is part of the bar.
- [The export of a real canvas is not on disk when its task starts] → the task stops as blocked and the run can be resumed.
- [FigCraft is in alpha and a new version may behave differently] → the tested version is in one constant, and a different one gives a warning.
- [A real design reaches git] → output goes to `.scratch/` only, and tracked files hold counts and problem kinds, never screen names or content of the large canvas.
- [The entry lets every project reach one wide folder] → the user chose this; the setup refuses the home folder and a drive root.
