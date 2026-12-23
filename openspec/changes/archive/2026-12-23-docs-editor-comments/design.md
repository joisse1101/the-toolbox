# Design

## Context

See proposal.md for why. The decisions shared by the four changes of issue 222 are in `openspec/changes/archive/2026-12-23-docs-editor-reader/design.md`, under "Shared by all four changes". They still hold.

- The server only reads the linked folder today (`viewer/backend/storage/report-files.ts`), and the routes are in `handleDocs` in `viewer/backend/server.ts`.
- `report-markdown.ts` renders with `react-markdown`. Its plugins work on the syntax tree, and the tests render it to a string without a browser.
- `useReport.ts` reads the open report every 3 seconds.
- A toolkit skill may import nothing from the viewer. `viewer/scripts/sync-skill-logic.ts` copies shared logic into a skill's `lib/`.
- `viewer/shared/skill-support/` already has an atomic write (`write-atomic.ts`) and a git-ignore check (`git-ignore-guard.ts`), both used by skills.
- The design files are in `.scratch/docs-editor-design/`, from the zip attached to issue 222.

## Goals / Non-Goals

**Goals:**

- One set of rules for what may happen to a comment, used by the server and the skill.
- Highlights that `docs-editor-placeholders` can keep when it shows values in place of placeholders.

**Non-Goals:**

- Comments that follow a renamed report. They stay in the file under the old name and are not shown.
- A lock between the viewer and the skill (see Risks).
- Controls of later changes: the Values switch, the Placeholders tab, the unfilled counts and Generate.

## Decisions

### The comments file

One JSON file for the whole folder, `{ "version": 1, "comments": [...] }`, written with indentation so a person can repair it.

| Field of a comment | Meaning |
| --- | --- |
| `id` | Random, made by the server |
| `report` | File name of the report |
| `number` | Highest number in that report plus one. Never renumbered |
| `quote`, `heading` | The selected text as rendered, and the heading above it (`""` when there is none) |
| `before`, `after` | Up to 40 characters of report text on each side of the quote |
| `text` | The comment |
| `status` | `open`, `addressed` or `resolved` |
| `revision` | Goes up by one with every change by the user |
| `createdAt`, `updatedAt` | UTC time |
| `replies` | Each `{ id, author, text, at }`, with `author` `user` or `claude` |

A reply from Claude may also hold `question: true`, or `change: { before, after }`. `after` is empty when Claude removed the text.

A file with another version, a missing field or a wrong type counts as unreadable as a whole. A missing file counts as no comments. Alternative: skip only the bad comments. Rejected, because the next write would drop them.

### Rules in one pure module, file access in another

- `viewer/shared/docs/comments.ts` is pure: parse and check the file's text, and one function per action (add, edit, delete, reply, edit or delete a reply, set the status, resolve all addressed, record an answer). Each takes the comments, an id and the time where it needs them, and returns the new comments or a refusal with a code.
- `viewer/shared/skill-support/comments-file.ts` finds the file, reads it, applies one of those functions and writes the result. It reads and writes in one step without waiting in between, so two requests to the server cannot interleave.

It refuses a comments file that is a link leading outside the folder. `writeAtomic` gets an optional hint for its error text, because its present one asks whether the file is open in Excel. Alternative: a server module plus a separate script in the skill. Rejected, because two writers of one format drift apart.

### Status rules

| Action | Allowed when | Result |
| --- | --- | --- |
| Edit or delete the comment | open | stays open, or is gone |
| Reply | any status | open |
| Edit or delete an own reply | any status | status unchanged |
| Resolve | open, addressed | resolved |
| Reopen | addressed, resolved | open |
| Claude's answer | open, `revision` as read | addressed |
| Claude's answer | `revision` has changed | answer stored, status unchanged |
| Claude's question | any status | question stored, status unchanged |

`revision` is what tells the skill that the user added something it has not read.

### Routes

All are under `/api/docs`. Every route but the first needs the same-origin header.

| Route | Does |
| --- | --- |
| `GET /comments` | `{ status, comments }` for the whole folder. `status` is `ok` or `unreadable` |
| `POST /comments` | Adds a comment to a listed report |
| `PATCH /comments/<id>` | Changes `text` or `status` |
| `DELETE /comments/<id>` | Deletes a comment |
| `POST /comments/<id>/replies` | Adds a reply |
| `PATCH` and `DELETE /comments/<id>/replies/<reply id>` | Changes or deletes an own reply |
| `POST /comments/resolve-addressed` | Takes `{ report }` |
| `POST /open` | Opens the linked folder in the file explorer |

A write answers with the same shape as the read, plus `gitTracked: true` when git tracks the file. A refusal is `409` with a code (`comments-unreadable`, `not-open`, `not-yours`), or `404` when the comment is gone. One read returns all reports, because the list needs every report's count.

### Git ignore

Before each write the server calls the existing check. For an untracked file that is not ignored, it adds the line to the linked folder's own `.gitignore`. The existing helper writes to the repository's root instead, so it gets an option for the target folder. The root may lie outside the linked folder, where the viewer must not write. A `.gitignore` that is a link is refused, and then the comment is not saved.

### Finding the commented text

`viewer/shared/docs/find-quote.ts` is pure and works on the report's rendered text, with each run of white space treated as one space:

1. Look for Claude's last `change.after` when there is one, else for `quote`. An empty `after` means the place is lost.
2. A place counts when the 12 characters next to it, on either side, equal the stored ones. A text of five words or more that occurs exactly once counts without that.
3. With several places, the most matching characters win, then the same heading, then the first.
4. With none, the comment has lost its place.

Step 2 is what stops a short word from jumping to a look-alike. The cost is that a short quote is lost when the words on both sides of it change. Alternatives: a position in the file, which every edit above it breaks, or a mark in the Markdown, which would change the report.

### Highlights are part of the rendered tree

A rehype plugin (a step on the rendered tree) takes the found ranges, splits the text nodes at their edges and wraps each piece in `<mark>`. The last piece carries a small numbered button that selects the comment. A piece under two comments names both. This keeps React in charge of the page and can be tested on a string. Alternative: the browser's CSS highlight feature. Rejected, because it cannot hold the numbered button.

The range the user selects in the browser must map to the same text. One function therefore walks both the rendered tree and the page's elements. It puts a space between blocks and table cells, and skips the numbers, the comment box and the text that stands in for an image.

### Selecting and typing

- Selecting text shows a small Comment button beside it, and the button opens the box. In `docs-review-reader-selecting-desktop.html` the box is simply open. Opening it at once would break copying text, because the highlight replaces the browser's selection.
- The box sits below the block that holds the end of the selection. In a table it sits below the table, because a cell is too narrow. When the text is lost, the box moves above the report, as `docs-review-reader-changed-desktop.html` shows.
- While the text is lost, the next selection is taken over without the button.
- The typed text of the comment box, replies and edits is kept above the rendered report and the comment cards, so a reload or new answers cannot clear it. It is lost when the user opens another report. The page asks first when there is typed text.

### Polling and notices

`GET /comments` is asked together with the report, every 3 seconds. A pure function compares the comments before and after a read and builds the notice "Claude addressed 3 comments". The notice goes away when the user opens another report or hands over again.

### The skill

`jois-doc-comments` holds `SKILL.md` and two scripts:

- `read-comments.mjs <report name>` prints the report's file name and its open comments as JSON, each with its replies, `revision` and whether it waits for the user.
- `write-answers.mjs <report name>` takes the answers as JSON on standard input: `id`, `revision`, `reply`, and either `question: true` or an optional `after`. The script takes `before` from the stored comment. It checks all answers before it writes any, and prints what it stored, kept open or dropped.

`SKILL.md` tells Claude to edit the report first and then store the answers. If the run stops in between, the comments are still open and nothing claims to be done. `after` is the new text as a reader sees it, without Markdown marks, because the viewer looks for rendered text.

The skill has `disable-model-invocation: true`, so only the user starts it. Its `allowed-tools` name the two scripts, `Read`, `Grep` and `Glob`. `Edit` is left out on purpose, so editing a report follows the user's own permission setting.

### Moved styles

`.confirm-dialog` and `.suggestion-value` are in `backlog.css`, but the dialog is a shared component and this tool needs both. They move to `viewer/frontend/src/shared/style.css` unchanged. `wordDiff` in `viewer/frontend/src/shared/lib/` shows the changed words.

### Differences from the design files

- The Comment button described above.
- The controls of later changes are left out, and the side panel has one heading, Comments, instead of two tabs.
- The three columns become two below 1200 px, with the panel under the report, and one below 800 px.
- The comment box says that git ignores the file only when the last write confirmed it or no repository is involved.

## Risks / Trade-offs

- [The viewer and the skill write within the same few milliseconds, and one change is lost] → Each reads just before it writes and then replaces the whole file, so the file is never half-written. A lock file could be left behind and block commenting, which is worse.
- [Claude gives an `after` that does not match the rendered text] → The comment shows that it lost its place, and the reply and the change are still shown.
- [Text in a report or comment tries to steer Claude] → The skill treats both as content, changes only two files and gets no edit permission of its own.
- [Git runs on each write and blocks the server briefly] → Writes come from one person, one at a time.
- [Comments are not in git, so they are lost with the folder] → Intended. The wiki page says so.
