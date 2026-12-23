# Design

## Context

See proposal.md for why. The server (`viewer/backend/server.ts`) uses Node built-ins only, listens on `127.0.0.1`, accepts only loopback host names and asks for the `X-Requested-With: the-toolbox` header on writes. `project-folders.ts` already holds the rules for which folder a browser may name. The viewer has no Markdown renderer. The config loader refuses unknown keys.

The design files are attached to issue 222 as a zip. Unzip it into `.scratch/docs-editor-design/`, which is git-ignored, before building.

## Goals / Non-Goals

**Goals:**

- A reader that later changes extend without a rewrite: placeholders are found once, in shared code.
- Learn early whether private values can be put into a Pandoc Word file safely.

**Non-Goals:**

- Controls that do nothing yet. The side panel, the Values and Placeholders switch, Hand to Claude, Generate Word, and the comment and unfilled counts are left out until the change that makes them work.
- Reports in subfolders, images, and editing report text.

## Decisions

### Shared by all four changes

These were agreed while exploring issue 222.

| Topic | Decision |
| --- | --- |
| Making files | Pandoc with its default settings. No custom script rules and no Word template. |
| PDF | Made from the Word file with LibreOffice, so both look alike. It keeps its placeholders. |
| Missing program | The Generate menu names the program that is not installed. |
| Private values | Kept only in the browser. Never sent to the server or written to a file. The browser fills them in as the Word file downloads. |
| Value that cannot be placed | The download stops. Places are matched by order, by total count and by the words around them. |
| Blocking a comment that holds a private value | Match whole words, so a saved `5` does not block every comment with a 5 in it. |
| Comments file | `.doc-comments.json` in the linked folder. Each write reads the file again and changes only its own comment, so the viewer and the skill do not overwrite each other. |
| Hand-over command | Run in Claude Code started in the linked folder, so the skill finds the comments file there. |
| One address | Browser storage differs between `localhost` and `127.0.0.1`, so `docs-editor-placeholders` sends one to the other. |

### Turn HTML parsing off instead of filtering HTML

`<DEV1>` is an HTML tag to a Markdown parser, so a renderer that skips HTML would drop it. A tag alone on a line also starts an HTML block, which would swallow the Markdown below it. The parser's two HTML rules (`htmlFlow` and `htmlText`) are therefore switched off through a small remark plugin. All HTML then arrives as ordinary text, which is also the safe outcome.

Alternative: parse HTML and rescue placeholders from the HTML nodes. Rejected, because the swallowed Markdown would need parsing again.

### `react-markdown` with `remark-gfm`

It builds React elements and never sets raw HTML, it drops unsafe link addresses by default, and later changes can wrap text nodes for comments. `remark-gfm` adds tables and task lists. Alternative: `marked` or `markdown-it` with a sanitizer. Rejected, because both return an HTML string that must be cleaned and injected.

### Placeholders are found in shared code

`viewer/shared/docs/placeholders.ts` exports a pure function that returns the placeholders in a piece of text, each with its position, its text and its kind (`tbc` or `named`). A remark plugin in the tool calls it on text nodes only, so code and link text are left alone.

### The linked folder is one key in the viewer config

`docsFolder` is an optional absolute path in `viewer/viewer.config.yaml`, saved through `saveConfig`, which keeps the user's comments. The browser never holds the path as the source of truth. Alternative: a second config file. Rejected, because one key does not justify another loader.

### Routes

| Route | Answer |
| --- | --- |
| `GET /api/docs` | `{ folder, status, reports }`. `folder` is `null` when none is linked. `status` is `unlinked`, `ok` or `unreadable`. |
| `PUT /api/docs/folder` | Takes `{ dir }`, checks it, saves it and gives the same answer as `GET /api/docs`. Needs the header. |
| `GET /api/docs/reports/<name>` | `{ name, content }`. |

The reply types live in `viewer/shared/types.ts`. The folder check reuses the private `confinePath` in `project-folders.ts` through a new exported function, and also requires that the folder exists and can be listed. A report name is accepted only when it matches an entry the list would return, and its real path must lie inside the real path of the folder.

### Polling for changes

The page asks for the open report every 3 seconds while it is visible, and compares the content with what it shows. Alternative: `fs.watch` with a stream to the browser. Rejected, because `fs.watch` is unreliable for editors that replace a file, and a local read of one small file is cheap.

### Layout without the side panel

The design shows three columns. This change builds the left column and the report, and the report takes the free width. `docs-editor-comments` adds the third column. The home card's text describes only reading, and each later change extends it. The folder screen leaves out the sentence about `.doc-comments.json` until that file exists.

The design review led to four more differences. The Change folder screen also names the linked folder in its title, like the other screens. Report headings render one level below the page's own heading, at the design's sizes. A wide table scrolls in its own box, and text lines stop at about 75 characters. On a phone, choosing a report brings it into view.

### The experiment

It runs first, in `.scratch/docs-editor-spike/`, on made-up text. Pandoc is not on this machine, so it comes from the `pypandoc_binary` package in a `.venv` inside that folder, which installs nothing system-wide. It answers:

1. Which Pandoc reader options keep `<DEV1>` in the Word file, in a sentence, in a table cell and alone on a line?
2. Does the Word file hold the placeholders in the same order and number as `placeholders.ts` finds them, including in headings and nested lists?
3. Can a placeholder that Word split over several pieces of text be replaced with its formatting kept, and does the file still open?
4. Does LibreOffice turn that Word file into a PDF without a window?

The answers are written into this file under "Experiment results". A failed answer does not stop this change. It means that `docs-editor-placeholders` and `docs-editor-generate` are thought through again before they are proposed.

## Risks / Trade-offs

- [Older code refuses the new config key] → The proposal names the rollback step, and the example config documents the key.
- [HTML that authors use on purpose, such as `<br>`, shows as text] → Accepted, because it is safe and predictable.
- [Uppercase HTML such as `<BR>` is highlighted as a placeholder] → Accepted, because it is rare and does no harm in a reader.
- [Two new dependencies bring many small packages] → They run only in the browser, and the lockfile pins them.
- [Polling reads a half-written file] → The next read, 3 seconds later, corrects it.

## Experiment results

All four questions have a positive answer, on the condition that Pandoc is not run with its default reader. The tests used Pandoc 3.9 (from `pypandoc_binary` 1.17) and LibreOffice 25.2.7.2 on Windows, on made-up reports. What the viewer's own renderer does with the edge cases below is assumed from how `remark` works and was not tested.

### 1. Reader options that keep the placeholders

Use this command:

```
pandoc report.md -f markdown-raw_html-native_divs-native_spans-tex_math_dollars-yaml_metadata_block -t docx -o report.docx
```

It kept `<DEV1>`-style placeholders in sentences, headings, nested lists, numbered lists, task lists, table cells, quotes and alone on a line. A tag alone on a line did not swallow the Markdown below it.

| Reader | Result on the main report (32 placeholders) |
| --- | --- |
| `markdown` (default) | 13 found, most named ones dropped as HTML |
| `markdown-raw_html` | all 32, in order |
| `gfm` | 19 found |
| `gfm-raw_html` | accepted without error, but still 19 |

`-raw_html` alone is not enough for every name. It lost `<DIV>` and `<SPAN>x</SPAN>` until `native_divs` and `native_spans` were also off. `tex_math_dollars` turned `$<MATH>$` into an equation, and a YAML block at the top dropped its `owner: <HIDDEN>` line until `yaml_metadata_block` was off.

Tables survived, and task lists kept their two checkbox symbols. A single line break became a space. The Markdown reader also differs from GitHub-style Markdown: without a blank line before them, a list, a heading or a quote stays part of the paragraph above. Adding `+lists_without_preceding_blankline-blank_before_header-blank_before_blockquote` fixed that in the test, and `-smart` kept quotes and `--` as typed. These extra options are not needed to keep placeholders.

The "Pandoc with its default settings" decision above therefore has to allow reader options. Custom script rules and a Word template are still not needed.

### 2. Order and number in the Word file

The Word file matched on the main report: 32 placeholders, same order, headings and nested lists included. It does not match in these cases, so `docs-editor-generate` has to handle each one.

| Case | What the Word file holds | What the fill must do |
| --- | --- | --- |
| Code span or code block | the placeholder, in a `VerbatimChar` run or a `SourceCode` paragraph | skip it |
| Link text | the placeholder, inside `w:hyperlink` | skip it |
| Image whose file is missing | the alt text as ordinary text | decide whether the reader counts it |
| Footnote | the placeholder in `word/footnotes.xml`, not in `document.xml` | read that part and order it by where the note is referenced or defined |
| A line `[TBC]: address` | every `[TBC]` becomes a link with the text `TBC` | nothing, if the reader treats the line as a link definition too |

Heading placeholders also appear, in lower case, in bookmark names such as `plan-for-tbc-owned-by-owner`. The fill changes only text, so a bookmark never receives a value.

### 3. Placeholder split over several pieces

Yes. Pandoc itself did not split any placeholder over several runs (a run is a piece of text with one formatting). The test split `<SPLIT_ME>` by hand into bold, italic and underlined runs with a spelling mark between them. The fill joins the `w:t` texts of a paragraph, finds the placeholders, puts each value into the first piece and empties the other pieces.

All 32 values, including one with `&`, `<`, `>` and quotes, read back in place. Paragraph and run formatting stayed unchanged, the value took the first piece's formatting, and `word/document.xml` was the only part that changed. The script used Python's DOM, which keeps the XML prefixes, so the same steps map to `DOMParser` and `XMLSerializer` in the browser. LibreOffice opened the filled file. Microsoft Word was not tried.

### 4. PDF without a window

Yes. This command made the PDF, with a timeout set by the caller:

```
soffice.exe --headless --norestore -env:UserInstallation=file:///<folder>/lo-profile --convert-to pdf --outdir <out> report.docx
```

All 32 values were in the PDF's text in order, and the page showed the headings, lists, checkboxes and table. The first run, on a new profile folder, also printed `Entity: line 1: parser error : Document is empty` while still exiting with 0 and writing both PDFs. It did not come back on the next run, and its cause was not found.
