# Tasks

## 1. Find and connect FigCraft

- [x] 1.1 Create `toolkit/skills/jois-figcraft-convert/` with a module that finds `figcraft-cli` (environment variable, PATH, usual install folder) and reads its version. Verify: a new test in `toolkit/tests/story/` covers each place, none found, and another version, with stand-in programs.
- [x] 1.2 Add `connect.mjs` with `--folder`, `--write` and `--check` as design D8 says. Verify: tests with a stand-in `claude` cover the preview, an existing entry, a refused folder and the check; `connect.mjs --folder <this repo> --check` lists the needed tools on the installed FigCraft.
- [x] 1.3 Docs task: added wiki/user-guide/toolkit/FigCraft.md (what FigCraft is for, how to connect it, what the folder limit means), modified wiki/_Sidebar.md, modified wiki/Home.md, modified wiki/user-guide/toolkit/Toolkit-Guide.md. Verify: `python scripts/check_docs.py` passes.

## 2. Convert made-up screens

- [x] 2.1 Write the page script that returns the drawn tree of a screen (boxes, styles, text lines, images, inline SVG, links), reusing the server and browser call of `canvas-export`. Verify: a browser test on the made-up export in `toolkit/tests/story/fixtures/canvas-export/` finds the filled-in list, the component and the image.
- [x] 2.2 Write the module that turns a drawn tree into FigCraft commands, with automatic layouts as design D4 says. Verify: unit tests cover text, box, border, corners, shadow, image, drawing, row and column.
- [x] 2.3 Add `convert.mjs`: pages, frames, chosen screens, batches, resuming, the refusal to replace a file, and the exit codes. Verify: tests run it on the made-up export with the installed FigCraft, and skip with a message when it is not installed; the file holds the expected pages and frames.
- [x] 2.4 Add the links between screens. Verify: a test reads the link of the made-up home screen back from the file.
- [x] 2.5 Add the comparison and the report as design D5 says. Verify: tests cover a good screen, a missing word, an element moved by 3 px, and no browser tool.
- [x] 2.6 Add made-up screens for a table, a form, a dialog over a page, wrapped text and a phone-sized screen, and fix the converter until each is `good`. Verify: the report of the whole made-up export lists every screen as `good`; when one stays `poor`, stop as blocked.
- [x] 2.7 Docs task: modified wiki/contributing/toolkit/Command-Details.md (how the converter works, the bar and the exit codes), modified wiki/user-guide/toolkit/FigCraft.md (how to convert a canvas). Verify: `python scripts/check_docs.py` passes.
- [x] 2.8 Read the page list of a real export (`artboards`, `annotations`, `launch` and `pages` in `canvas.json`), keep pages, places and titles, and give the made-up canvas that shape. Verify: tests cover several pages in order, a title above a row, the opening page and an unknown page.

## 3. Convert a design system

- [x] 3.1 Read a design system from its zip or folder and convert its tokens into variables with modes and references, and into styles, as design D10 says. Verify: tests on a made-up design system cover two themes, a reference, colour, size and font tokens, a shadow, a text style and a token with no match.
- [x] 3.2 Convert each example of each `components/<name>/preview.html` into a variant on the page `Design system`, with previews that use classes and previews drawn by a script. Verify: tests cover both kinds, a variant name used twice, a preview that cannot be split and a colour bound to its variable.
- [x] 3.3 Carry the READMEs over as documents, and add the completeness counts to the report. Verify: tests read a rule back through FigCraft, and a missing component or document makes the conversion `poor`.
- [x] 3.4 Bind the values of screens and components to variables and styles, as design D11 says. Verify: tests change a variable in a converted file and see the new colour in a rendered screen and a component, and a written-out value stays plain and is listed.
- [x] 3.5 Place instances for the components a screen's source names, with properties for texts and icons, variants for other settings, and plain layers where an instance would miss the bar. Verify: tests change a main component and see it in two rendered screens that keep their own labels, and cover a nested icon, a class-only component, an unclear match and the counts of the report.
- [x] 3.6 Write the skill's `SKILL.md`: when to use it, asking for the export zip, reading a design system's files, running the converter and explaining the report. Verify: `python toolkit/check_toolkit.py` accepts the skill.

## 4. Try this repo's own designs

- [x] 4.1 Convert this repo's design system and canvas from the paths in `.scratch/figcraft-trial/README.md` into `.scratch/figcraft-trial/`. Block when the zip is missing. Verify: the file opens with `figcraft-cli info` and holds every screen of the export.
- [x] 4.2 Fix the converter, with a made-up screen and a test for each kind of problem, until no screen and no design system component is `poor` or `not checked`, and each linked screen shows its own theme. Verify: the report shows it, and a dark screen and its components are compared by eye with the original; when it does not, stop as blocked and give the counts and reasons. Do not start group 5.
- [x] 4.3 Link the uses that stay plain because "its layers differ": find the first layer that has no match and fix the cause. Keep a use that holds other components plain, with those inside it linked, when no second use shares its variant, and let one use that cannot be linked leave the others of its screen linked. Test both with made-up components. Verify: on this repo's canvas no use is plain because its layers differ, every screen is good, at least 465 uses are instances, and a changed main Badge shows inside a table.
- [x] 4.4 Keep the design system page tidy: add a variant to a component only when an instance uses it, and lay the added variants out without overlap, each beside its component. Verify: a test finds no unused added variant and no two overlapping variants, and the picture of the page of this repo's design system is looked at.
- [ ] 4.5 Make the converter faster without changing a result: profile one linked batch and the design system step, and remove the largest waste. Verify: the seconds per linked screen before and after are measured on an otherwise idle computer, with 8 seconds as the aim, and the reports of both runs are equal.

## 5. Try the large real canvas

- [ ] 5.1 Convert the large real canvas and its design system the same way, to `.scratch/figcraft-trial/` only. Block when the zip is missing. Verify: `figcraft-cli info` shows every screen and page of the export, and the time and file size are noted.
- [ ] 5.2 Fix the converter as in 4.2, with made-up content only in tests, until the report meets the bar. Look at the picture of each component that only the picture comparison calls `poor`, and fix it or show that the comparison is wrong. Verify: no screen and no design system component is `poor` or `not checked`; otherwise stop as blocked, because the next changes must not start.
- [ ] 5.3 Docs task: modified wiki/user-guide/toolkit/FigCraft.md (known limits found in the trial, in counts and kinds, with no name or content of the large canvas). Verify: `python scripts/check_docs.py` passes.

## 6. Connect and test the whole change

- [x] 6.1 Word `connect.mjs`, the skill and wiki/user-guide/toolkit/FigCraft.md for a folder that holds designs only, kept beside the projects folder and with the same subfolders. Verify: the connect tests and `python scripts/check_docs.py` pass, and no text tells the user to name the projects folder.
- [ ] 6.2 Copy this repo's finished FigCraft file and the large real canvas's to their places in the user's designs folder, and replace nothing there. Verify: `figcraft-cli info` opens both copies.
- [ ] 6.3 Run `connect.mjs --folder <the user's designs folder>` as a preview, then with `--write`, which the user approved. Verify: `claude mcp get figcraft` shows the entry and `--check` passes. No machine path enters a tracked file.
- [ ] 6.4 Run the project's tests and fix what fails. Verify: `cd toolkit; python check_toolkit.py; python -m pytest`, `node --test` over `toolkit/tests/story/*.test.mjs`, and in `viewer/` `npm test`, `npm run lint` and `npm run typecheck` pass.
