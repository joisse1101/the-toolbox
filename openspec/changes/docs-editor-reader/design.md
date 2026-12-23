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
