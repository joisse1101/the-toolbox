# Design

## Context

The archived change `save-design-in-issue` (design D8) added `bundle-artboard.mjs`, which turns a saved board into a file that opens on its own. It was checked on one canvas, and it assumes that every `/_blob/` link is the design system's `bundle.css` and that `support.js` is the only script to remove.

A probe of the Toolbox Viewer Pages canvas showed what is known and what is not:

- `read` saves only the board file. `support.js` and the `/_blob/<hash>` stylesheet are not saved and are not readable at any file path.
- The hash in a `/_blob/` link is not the MD5 of the design system's `bundle.css`, so a link cannot be matched to a file by its name.
- The canvas's own export (Share > Export in claude.ai) maps each `/_blob/` hash to a real file, ships `support.js` and `vendor/`, writes a README and lists what it could not include. No tool can call it.
- Only two of 19 boards were read, and each held one stylesheet. The boards from the bug reports were not identified, so the reports are explained by the code, not reproduced.

## Goals / Non-Goals

**Goals:**
- A wrong export becomes a visible stop that names the board and the reference, never a silent gap.
- The user has a working path, the canvas's own export, whenever the script cannot be sure.

**Non-Goals:**
- Fetching `support.js` or a `/_blob/` file by other means. No path serves them, and a guessed URL would be a request to claude.ai that the user did not approve.
- Keeping a board's click behaviour in the hands-off path. It stays dropped and reported, as in D8.
- Running the claude.ai export from the command.

## Decisions

### D1. Detect, do not repair

The script keeps its current rewrites for the one-stylesheet case and adds a scan after them. A board with two distinct `/_blob/` hashes cannot be mapped, so the script lists both hashes and flags the board instead of choosing. Alternative: map the first hash to `design-system.css` and ignore the rest. Rejected, because that is today's silent gap.

### D2. One scan, one exit code

After bundling, the script scans each output file for `src=` and `href=` values and for `url(`, and flags any that is not a relative path to a file in the output folder, is an absolute `claude.ai` address, or contains `_blob/`. It prints one line per hit as `<file>: <reference>` and exits with code 3 when there is any hit. Codes 0, 1 and 2 keep their meaning. The files are written before the exit, so a user can open them to see the state. The write-issue command reads the exit code and the lines. Alternative: print only, with exit 0. Rejected, because the command has to tell a clean export from a flagged one without parsing prose.

An in-page link such as `#section`, a link to a sibling `<stem>.html` and a `data:` URI are not hits, because each is self-contained. A relative path whose target lies outside the scanned folder is a hit even when the file exists, because it would not be in the zip. The script also reads `srcset` and `@import`, and prints the distinct `/_blob/` hashes of a board as `/_blob/ links`, because any `/_blob/` reference, not only a stylesheet, is a file it cannot map. A `mailto:` or a link to another site is flagged, because the zip becomes a public attachment, and the user decides.

### D3. The manual export is a stop, not a mode

The command does not ask about the export up front. It runs the hands-off path, and only on exit code 3 does it ask for a zip, which keeps the common case a single run. The user's reply gives a path. The command unzips into `.scratch/<name>-design/` with `Expand-Archive` on Windows or `unzip` elsewhere, then runs the same scan, as a small call of the script with a `--scan-only <folder>` option that reads the files in place and writes none. Alternative: always ask for the export. Rejected: the user named hands-off as the ideal.

### D4. The zip layout is an assumption until one sample exists

The app's export holds the boards, `support.js`, `vendor/`, `assets/` and a README, but its exact folder layout was not seen. The unzip step therefore scans every `.html` file at any depth and does not move or rename files. Task 1.1 asks the user for one real export zip, and the spec scenarios for the zip path are checked against it. If the layout differs, only the scan's file discovery changes.

### D5. The plan skill reports and does not stop

The plan skill's copy step already runs the script and relays its output. It keeps going on exit code 3 and tells the user which boards were flagged, because no user is waiting at that step and a flagged copy is still better to read than none. A flagged copy is marked as such in the reply.

## Risks / Trade-offs

- [The scan flags a harmless reference, such as a link to a public site.] → It names the reference and the user reads it. The user can say to go on, and the command then presents the draft with a line naming the reference.
- [The scan misses a reference built at run time, for example `"/_blob/" + id`.] → Accepted. The app's own export has the same limit, and the script only reads static markup.
- [The zip layout assumption is wrong.] → See D4: it costs one function, and task 1.1 settles it before the unzip step is written.
- [Two boards from the bug reports were never opened.] → The new tests use made-up boards with the shapes the code allows. A real board that fails in another way will show as a scan hit, which is the point of D2.
- [Exit code 3 breaks a caller that expects 0 or 1.] → The only callers are write-issue and the plan skill, both changed here.
