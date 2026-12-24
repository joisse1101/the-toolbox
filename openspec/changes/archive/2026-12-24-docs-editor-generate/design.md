# Design

## Context

See proposal.md for why. Two earlier designs hold decisions that stay in force: `openspec/changes/archive/2026-12-23-docs-editor-reader/design.md`, under "Shared by all four changes" and "Experiment results", and the design of `docs-editor-placeholders`, which is archived before this change is built.

- `placesOf(content)` returns the places of a report in the order of its rendered text, footnotes last. `resolveValues` says which value each one has.
- The server uses Node built-ins only. `server.ts` starts other programs with an argument list and no shell, and tests replace those functions with stand-ins.
- A Word file is a zip. Its text is in `word/document.xml`, and footnotes are in `word/footnotes.xml`.
- Pandoc 3.9 for tests is in `.scratch/pandoc/.venv/`, at `Lib/site-packages/pypandoc/files/pandoc.exe`. It comes from `pip install pypandoc_binary` in that `.venv`. LibreOffice is in its usual install folder on this computer.
- The design files are in `.scratch/docs-editor-design/`.

## Goals / Non-Goals

**Goals:**

- A value lands on its own place or nowhere.
- A report cannot make the server read a file, open a connection or run something.

**Non-Goals:**

- The same look as the reader. Pandoc's own styles are used.
- A list of earlier runs, or several runs at once.
- Installing a program for the user.

## Decisions

### The Pandoc command

```
pandoc -f <reader> -t docx --sandbox --data-dir <run folder> -o <run folder>/report.docx
```

The report goes in through standard input, so its name is never an argument. The reader is one constant:

```
markdown-raw_html-native_divs-native_spans-tex_math_dollars-yaml_metadata_block
+lists_without_preceding_blankline-blank_before_header-blank_before_blockquote
+autolink_bare_uris-smart-implicit_figures
-pandoc_title_block-raw_tex-latex_macros-raw_attribute-definition_lists-example_lists-line_blocks-fenced_divs-bracketed_spans
-superscript-subscript-inline_notes-citations-header_attributes-inline_code_attributes-fenced_code_attributes-link_attributes
-grid_tables-multiline_tables-simple_tables-table_captions
```

(one line in the code). The first line keeps the placeholders, as the experiment found. The second makes lists, headings and quotes start where the reader starts them. The third turns bare addresses into links, keeps quotes and `--` as typed, and stops Pandoc from writing the description of a lone image twice. The rest switches off marks that only Pandoc knows. The reader shows them as text, while Pandoc drops a first line with `%` or a `\begin{x}` part and changes `x^[TBC]^`. This was tried on 2026-12-23. Lists such as `a)` stay on, because without them `1)` is no list either.

`--sandbox` stops Pandoc from reading files or addresses that the report names. This was tried with Pandoc 3.9 on 2026-12-23: a remote and a local image were not fetched, the exit code was 0 and all placeholders were there. `--data-dir` keeps a personal `reference.docx` from changing the look.

Alternative: allow images from the linked folder. Rejected, because without the sandbox a report could also bring in any other file of the computer, or call an address.

### The PDF command

LibreOffice turns the Word file into a PDF with the command under "PDF without a window" in the experiment results. Its profile folder lies in the run folder, so a LibreOffice window that is already open does not get in the way.

### One run

- Each run has its own folder under the system's temp folder. It is removed when the run ends, also after a failure. Removal is tried again for a short time, because Windows may still hold a file of a stopped program.
- One run at a time. A second request is refused with `409` and the code `busy`.
- The server stops the program when the browser closes the request (Cancel) or after 2 minutes. On Windows it uses `taskkill /T /F` on the program's own process id, because `soffice.exe` starts a second process.
- At most the last 4,000 characters of the program's messages are kept, for the error message. The run folder's path is left out of them.

### Routes

| Route | Does |
| --- | --- |
| `GET /api/docs/programs` | `{ pandoc, libreOffice }`, each `{ found, key }`. `key` is the config key when its path is wrong, else `null`. It searches again on each request |
| `POST /api/docs/generate` | Takes `{ report, format }`, with `format` `docx` or `pdf`. Answers `{ content, file }`: the report's text that was used, and the file as base64. Needs the same-origin header |

A refusal or failure carries a code: `no-pandoc`, `no-libreoffice`, `busy`, `failed` (with the exit code and the messages) or `timeout`. The text comes back because the report may have changed since the page last read it, and the values must be matched to the text that was used. Alternative: the page sends the text. Rejected, because the server should convert only what is in the linked folder.

### Finding a program

A new module `viewer/backend/storage/programs.ts` tries in this order: the config key, each absolute folder of `PATH`, the usual install folders. On Windows only `.exe` files count. The usual folders are `Pandoc` under the user's local application data and under Program Files, `LibreOffice\program` under both Program Files folders, and `/Applications/LibreOffice.app/Contents/MacOS` on macOS. A config path that does not exist is not replaced by the search, so that a typing error is seen.

`pandocPath` and `libreOfficePath` are checked like `docsFolder`: text, not empty, absolute. The page cannot change them. They are edited by hand, because a request that could name a program to run would be a risk.

### Which place in the Word file a value belongs to

`viewer/shared/docs/match-places.ts` is pure. It takes the places of the report and those of the Word file, each with its placeholder and the letters and digits next to it, 12 on each side.

1. A named value goes to every place of its name in the Word file. When the file has fewer than the report, the value cannot be placed.
2. When the `[TBC]` of both sides have the same number, they are paired by order. A pair counts when both sides of the words around it agree and as many places have those words in the file as in the report. It also counts when one side agrees and no other place on either side shares its words, because an extra `[TBC]` next to a missing one would shift the order.
3. When the number differs, or a pair does not agree, a `[TBC]` of the report belongs to the only one in the file whose words agree on both sides. None gives the reason "no [TBC] left at this place", and several give "two places look the same".

When two `[TBC]` of the report have the same words around them, step 3 places neither.

Only letters and digits are compared, because the two programs differ in white space, quotes and list marks. Placeholders next to a place are left out of the comparison on both sides, so that a filled neighbor does not matter. Only filled places are checked, so a report without values always downloads.

The last three rows of the table "Order and number in the Word file" in the experiment results are settled by this. An image's description may add a `[TBC]` to the file, which step 3 handles. A name in a description gets its value like every other place of that name, and the message counts the places filled in the file. Footnotes are read from their own part and come last on both sides. A line `[TBC]: address` turns every `[TBC]` into a link on both sides.

### Changing the Word file

A module in the tool reads the zip with `fflate`, changes `word/document.xml` and `word/footnotes.xml`, and writes the zip again. Every other part keeps its bytes.

1. For each paragraph, join the texts (`w:t`) outside `w:hyperlink` and outside runs with a code style (`VerbatimChar`, or one that ends in `Tok`, which Pandoc gives to colored code). Skip paragraphs with the style `SourceCode`.
2. Find the placeholders in the joined text with `findPlaceholders`.
3. Put the value into the first piece of a placeholder and take the rest of it out of the others, from the last placeholder to the first. Set `xml:space="preserve"` on each changed text.

Characters that XML does not allow are left out of a value. The XML declaration is written back, because the browser's serializer drops it. The functions that read and write XML are passed in: the browser's own in the page, `@xmldom/xmldom` in the tests.

Alternatives: replace text in the XML with patterns, which breaks on split placeholders, or the browser's `DecompressionStream` with own zip code, which is more code to keep right than one small library without dependencies.

### The page

| State | Artboard | Difference |
| --- | --- | --- |
| Button and menu | `docs-generate-menu-default-desktop.html` | No Script settings link. The PDF note says "PDF, keeps the placeholders" without naming a script |
| LibreOffice missing | `docs-generate-menu-nopdf-desktop.html` | Names LibreOffice and its key in place of the rule |
| Building | `docs-generate-run-running-desktop.html` | "Pandoc is building …" or "LibreOffice is building …" in place of "Your script". For a PDF it adds "This can take a minute." |
| Downloaded | `docs-generate-run-done-desktop.html` | None |
| Program failed | `docs-generate-run-error-desktop.html` | Names the program, no command line and no Script settings link |
| Values not placed | `docs-generate-fill-error-desktop.html` | "The Word file" in place of "the file your script made". The sentence that placeholders stay highlighted is left out, because Pandoc does not highlight them |
| Pandoc missing | `docs-generate-link-empty-desktop.html` | Names Pandoc and its key, with Check again in place of Open Settings |

`docs-generate-link-nomatch-desktop.html` and the three `docs-setup-settings-*` files show script rules and are not built.

The state of a run lives above the report, so a reload of the report does not clear it. Opening another report cancels a run and clears its message. The Word file always gets the values, also while the page shows placeholders, as the menu says.

## Risks / Trade-offs

- [Older code refuses the new config keys] → The proposal and the example config name the lines to delete.
- [Pandoc reads something differently from the reader, such as `H~2~O`] → Accepted. The content is there, and a value is still placed by the words around it or refused.
- [A newer Pandoc changes style names or options] → A code style with another name would let a value into code. Task 5.2 checks this with the real program, and the wiki names the version that was tried.
- [Microsoft Word was not tried] → LibreOffice opens the filled file. The wiki marks Word as unchecked until the user has opened one.
- [LibreOffice's first start on a new profile is slow] → The page shows that it is building, and the limit is 2 minutes.
- [Tests run where neither program is installed] → They use stand-ins. The checks with the real programs are in the last task group.
