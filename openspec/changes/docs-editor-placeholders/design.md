# Design

## Context

See proposal.md for why. The decisions shared by the four changes of issue 222 are in `openspec/changes/archive/2026-12-23-docs-editor-reader/design.md`, under "Shared by all four changes". They still hold.

- `viewer/shared/docs/placeholders.ts` finds placeholders in plain text. `remarkPlaceholders` in `remark-plugins.ts` wraps each one in a span, and leaves out code and link text.
- `report-text.ts` turns a report into one string. The same walk reads the rendered tree and the page's elements, so an offset means the same place in both. Comments depend on that.
- `rehype-marks.ts` wraps commented text in `<mark>`. The number buttons sit inside the marks.
- Every write of a comment goes through `useActions.ts`.
- `GET /api/docs` lists only the names of the reports.
- The design files are in `.scratch/docs-editor-design/`, from the zip attached to issue 222.

A **place** below means one placeholder at one position in a report.

## Goals / Non-Goals

**Goals:**

- One function that says which value belongs to which place. `docs-editor-generate` uses the same one.
- No code path from a value to a request.

**Non-Goals:**

- Protection from other software on the computer. Browser storage is not encrypted.
- A search for a new value in comments that are already saved.
- Values in the outline. It keeps the placeholders.
- Values that follow a renamed report or a moved folder.

## Decisions

### Where values are kept

`localStorage`, one entry per report, under `docs-editor.values:` followed by the folder's path and the report's name as a JSON pair. One entry per report means that two browser tabs on two reports do not overwrite each other. A `storage` event updates a tab when another one changes the same report.

| Field of the entry | Meaning |
| --- | --- |
| `version` | `1` |
| `named` | `{ name, value, places }` for each filled name. `places` is the last count, for "Was: `<LEAD>`, 2 places" |
| `tbc` | `{ id, value, place }` for each filled `[TBC]`. `place` is described in the next section |

An entry that is not valid or has another version is not overwritten. The panel says that the saved values cannot be read, and Clear all values removes them. When `localStorage` throws, the values stay in memory and the panel says that they are lost when the page closes.

Typing saves at once, so there is no Save button. An empty field, or one with only white space, removes the value. Outer white space is left out when a value is used.

### Places come from the rendered tree

A new function in the tool, `placesOf(content)`, runs the same pipeline as `buildReportText` and returns the places in the order of the text, which puts footnotes last. Each has the placeholder's text and kind, its range in the report's text, and for a `[TBC]` its heading, its label and up to 40 characters on each side.

The label is the heading above, or "Cover" when none but the title stands above, and then:

1. In a table: the first cell of the row that holds a letter and is not the placeholder's own cell. With more than two columns the column's heading follows.
2. Otherwise: the words before the placeholder in its block, up to 40 characters, without a colon at the end. When there are none, the words after it.

`docs-fill-panel-default-desktop.html` shows "Development Plan, milestone 3 date", which no rule can build. The label there is "Development Plan, Export to Word, Completion Date". Equal labels get " (2)", " (3)" and so on in the order of the report.

### Which value belongs to which place

`viewer/shared/docs/placeholder-values.ts` is pure. `resolveValues(places, stored)` returns the value of each place and the values without a place. A named value belongs to every place of its name. For a `[TBC]` the steps are:

1. **Same label.** The stored place and the current places with the same heading and label. When there is one now and there was one when the value was stored, it matches. Each stored place therefore also holds how many places shared its label.
2. **Look-alikes.** When several share a label, the 12 characters on both sides must be equal and must fit only one place. When the places cannot be told apart and their number has not changed, their order decides.
3. **Other label.** The 12 characters on both sides are equal and fit only one place in the report.
4. Otherwise the value has no place. A place takes one value at most, and the step that comes first wins.

When one step gives two values the same place, a value stored with exactly that place takes it, and otherwise neither does. Steps 2 and 3 also ask that the stored place could be told apart when the value was stored, so the entry holds how many places looked the same.

After a match the stored place is updated to the current one, so that it follows small edits. A value without a place keeps its stored place, so it returns by itself when the text does. That also covers a report that was read while it was half written.

Alternative: count the `[TBC]` from the top. Rejected, because one added placeholder would move every value below it onto the wrong place.

### Showing a value

The syntax tree keeps the placeholder's text, so offsets, marks and the outline do not change. The last rehype step, after the marks, replaces the text inside a filled placeholder's span: the first highlighted text gets the value, or the first text when none is highlighted, and the others become empty. The span gets the class `ph-filled`, the title "Your value for `<LEAD>`" and the placeholder in `data-placeholder-text`.

With placeholders shown, a filled one keeps its text and only takes the class `ph-filled`, as `docs-fill-panel-filled-desktop.html` shows.

The walk of the page's elements reads a node with that attribute as one text, the placeholder. A selection that starts or ends inside it is widened to the whole placeholder. So a quote and the words around it can never hold a value.

Alternative: put the values into the Markdown before rendering. Rejected, because a value could then be read as Markdown and every offset would differ between the two views.

### The switch

It starts with Values when the report has a value, else with Placeholders, as the design files show. The first value typed turns it to Values, unless the user has chosen Placeholders. A choice by the user holds until the page is loaded again.

### Counts for every report

The server cannot count, because it does not know what is filled. `GET /api/docs` therefore gives each report a `stamp`, made of the file's size and time of change. The page reads each report whose stamp is new, four at a time, keeps only its places, and works out the counts. The open report uses the text that is read every 3 seconds anyway. A report that cannot be read shows no count. Alternative: the server sends the places. Rejected, because the server would need the Markdown renderer.

### Refusing a text that holds a value

`viewer/shared/docs/private-values.ts` is pure. `findPrivateValue(text, values)` returns the first match and its placeholder, longest value first, and `replacePrivateValue` writes the placeholder in its place.

- A value matches when no letter, digit or underscore touches it, ignoring case. White space matches any white space, and both sides are brought to the same Unicode form (NFC) first.
- A Chinese, Japanese, Korean or Thai character needs no border and closes none, because those scripts write no spaces between words or join particles to a name.
- The values checked are those of every listed report of the folder, because one comments file serves them all. The values of the open report come first.

One function wraps the four calls that send text: add comment, change comment, add reply and change reply. It checks before it calls, so a new control cannot leave the check out. The check runs when the user chooses Save. While a text is refused it runs again on each key, and Save comes back when the value is gone. Typing does not show the message before the first Save, because a value may be part of a word that is not finished.

The message follows `docs-review-comment-error-desktop.html`. For a `[TBC]` it names the label too: "your value for [TBC] (Budget, Staff Cost)". The quote and the words around it are not checked. They come from the report file, which is already in the folder.

### One address

The server listens on `127.0.0.1` and `npm start` opens `localhost`, so `localhost` stays. For a page address on the other host the server answers `302` with `Cache-Control: no-store`. A permanent redirect would be remembered by the browser after a rollback. Built files and the API are not redirected, so scripts that call the API keep working. Another `PORT`, and the Vite dev server on port 5173, are other addresses to the browser with their own values. The wiki page says so.

### Differences from the design files

- The label of a table cell, as described above.
- The Generate button and its menu are left out until `docs-editor-generate`.
- Links marked "Canvas step" are not part of the product.
- The message about an unreadable or refused storage is new.

## Risks / Trade-offs

- [A value stays in the browser after its report is deleted or renamed] → It is not shown, sent or used in the check. The wiki says to rename the report back, or to clear the browser's data for `localhost`.
- [A short value such as `5` blocks a comment that says "5 rows"] → The message says why, and Replace or other words solve it. Whole words keep this rare.
- [The user writes a value in another form, such as only a first name] → Not detected. The wiki says so.
- [A value moves to the wrong one of two look-alike places] → Only when their number is the same and nothing around them differs. In every other case the value is listed without a place.
- [Many large reports are read for the counts] → Each is read once for each change of its file, four at a time.
- [Bookmarks on `127.0.0.1` lose the panel sizes kept there] → They are set again once.
