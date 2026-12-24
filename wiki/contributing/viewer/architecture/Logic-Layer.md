# Logic Layer

The shared code in `viewer/shared/` and the script that copies it into the story skills. For how the files it handles are laid out, see [Data Folder](Data-Folder.md).

## Zones

The code is in four zones that depend in one direction only, and the linter (`npm run lint`, rules in `viewer/eslint.config.mjs`) enforces it. `viewer/test/lint/zones.test.ts` lints made-up breach and clean imports, so a broken or loosened rule fails `npm test`. `viewer/shared/` imports nothing outside itself. `viewer/backend/` imports `viewer/backend/` and `viewer/shared/`, and `viewer/frontend/` imports `viewer/frontend/` and `viewer/shared/` (the guidelines included). The backend and the frontend never import each other, so code that both need goes to `viewer/shared/`. `toolkit/` imports nothing outside itself. Nothing in `viewer/shared/` imports the backend or the frontend, and nothing imports the contents of `viewer/data/`.

Imports use three `#` aliases, `#shared/*`, `#backend/*` and `#frontend/*`, defined once in the `imports` field of `viewer/package.json` (they map to `viewer/shared/`, `viewer/backend/` and `viewer/frontend/`). Node, `tsc` and Vite all resolve them, and the specifier keeps its file extension, for example `#shared/backlog/ids.ts`. Use an alias for an import that crosses a zone or climbs two or more folders to another part of the same zone. Keep short relative imports, and relative imports inside one feature. `viewer/shared/` internals and `toolkit/` stay relative, because `viewer/scripts/sync-skill-logic.ts` follows only relative imports. The lint resolver (`eslint-import-resolver-typescript`) resolves the aliases before the zone rules apply, and `npm run typecheck` reports a `#` import that no alias maps.

## What the layer is

`viewer/shared/` is pure logic: no DOM and no HTTP. It is shared by the server, the browser and, as a generated copy, the story skills (see "The sync script" below). It is TypeScript in ES modules, and there are no `.cjs` files: the server's storage code in `viewer/backend/storage/` imports the shared storage modules like any other module. It is grouped in folders by domain. Code only the skills use sits in `viewer/shared/skill-support/`, code only the server uses sits in `viewer/backend/storage/`, and code only the browser uses sits under `viewer/frontend/src/`, for example in `viewer/frontend/src/shared/lib/` (`collapse`, `panel-size`, `word-diff`) and `viewer/frontend/src/tools/backlog/features/stories/` (`story-table`). There is no backup feature.

## Backlog modules

`viewer/shared/backlog/csv.ts` parses and serializes CSV. `viewer/shared/backlog/story-text.ts` composes and parses the "As ... I want ... so that ..." text and the acceptance-criteria cell text. The role keeps its article, so `asA` reads "a team lead" or "an approver", and `roleIsBlank` treats a bare "a" or "an" as empty.

`viewer/shared/backlog/model.ts` is the pure conversion between CSV and the story model. Known columns (`COLUMNS`, including `Frozen`) are matched by header name. `Frozen` is `Yes` or empty and is valid only on a story with an ID. `No design` is `Yes` or empty (`story.noDesign`), written only for a marked story, kept when the story is frozen, and added to an older file on load like the other columns. An old `Locked` column is ignored on load and dropped on save (never read as frozen). `loadBacklog(text, { placeholderIds, initials })` passes the backlog's initials to `renumber`. Unknown columns round-trip untouched in `story.cells`, and a User Story or User Acceptance Criteria cell that cannot be parsed keeps its raw text.

`viewer/shared/backlog/ids.ts` handles story IDs such as `B1-IAM-0003`: `<initials>-<epic prefix>-<NNNN>`. The initials belong to the backlog, the epic prefix is the first letters of the epic name's words, and the number is the position within the epic. When two Epics give the same prefix, the later one gets a digit (`IAM`, `IAM1`, `IAM2`). IDs are derived, not stable. `renumber(stories, initials)` recomputes them on add, delete, reorder, move and open, and rewrites the `Depends On` links (IDs separated by `;`) so each link follows its story. Keep this invariant when touching story ordering.

A frozen story (`story.frozen`) is read-only and a fixed point of `renumber`. It keeps its whole code, and only the epic part of that code is pinned: its epic keeps that prefix even when the backlog's initials change. Other stories take the current initials and the lowest free numbers around the frozen ones (reserved per full prefix), so gaps are fine. A frozen flag cannot be removed. The guards live in the same file:

- `moveStory`, `moveGroup`, `removeStory`, `removeStories` and `commitEpic` leave a frozen story alone.
- `applyBulk` skips a frozen story completely and reports how many it skipped.
- `freezeStories(stories, ids)` is the only way to set the flag. It skips stories without an ID and returns them.
- `moveToProposed` refuses a frozen story, and a review suggestion on a frozen story is never applicable. The `unlock` action is gone: the writer rejects it and an old `unlock` row loads as stale.

Other backlogs' links to a story must follow its ID, so `ids.ts` also holds the pure functions that work out and apply the changes. `idChanges(before, after)` compares two versions of one backlog's story list, matched by the stories' in-memory `id`. It returns a map of old code to new code, which is `recodedBetween` plus a `''` entry for each story with a unique code that is gone, meaning deleted. A code that more than one story had is left out, because no link to it can be told apart. `relinkStories(stories, changes)` rewrites each `Depends On` entry that exactly matches a key of the map, drops the entries whose new code is `''`, removes repeats and renumbers nothing. Every entry is looked up once, so a swap of A to B and B to A is applied once, and it returns the same array when no story changes. `loadBacklog` also returns `parsed`, the story list as the file held it before its renumber, with the same `id`s as `stories`, so `idChanges(parsed, stories)` names the IDs that the load renumbered.

`backlogProblems(stories, otherCodes?)` takes an optional set of the other backlogs' story codes and treats them as existing, so a link to another backlog is not reported as missing. Cycles are still followed only inside `stories`. Without the set it behaves as before. The review skill's `backlogChecks` takes the same set as `otherCodes`, and `read-backlog.mjs` fills it from the data folder's other backlogs.

`viewer/shared/backlog/other-backlogs.ts` holds `indexOtherBacklogs(backlogs, openName, openStories)`, which turns the other backlogs' story lists (`{ name, stories }`) into two lookups: `byCode` (code to `{ backlog, title }`, for the labels in Depends On) and `dependentsOf` (code of an open-backlog story to its dependents in other backlogs, for Required by). A backlog named `openName`, a story without a code and a dependency on a code no open story holds are left out. The backlog tool builds the lists with the file API (`useOtherBacklogs`) and never writes them.

`viewer/shared/backlog/relink-text.ts` applies a change map to the text of the files of a backlog that is not open: `relinkBacklogText`, `relinkProposalsText` (the proposals file has the same columns plus `Benched`, so it is the same rewrite) and `relinkReviewText` and `relinkDesignIndexText` (the `design-index.csv` of a backlog). Each returns the new text, or `null` when the text would not change, so the caller writes nothing. The two story files are rewritten row by row, with `relinkStories` on the `Depends On` cell only, so every other cell, row and column, an unknown column and the header order stay as they are, and a cell that names no changed ID keeps its exact text. The text is written with the portal's CSV writer, so it ends in CRLF and keeps a BOM if the file had one. `relinkReviewText` reads the rows with `parseReview`, moves the open ones with `retargetRows` and writes them with `serializeReview`, and it throws when the text is not a review file. In `retargetRows`, an applied or dismissed row stays as written, and a row on a story that is gone keeps its ID instead of getting an empty one, so it is shown as out of date. A deleted entry leaves the Current list of a Depends On row, and Suggested, which names one story, keeps its text. `relinkDesignIndexText` reads the rows with `parseDesignIndexCsv` (`viewer/shared/design/design-index-csv.ts`), renames the story IDs with `retargetDesignRows`, drops the rows of a story whose change is `''`, and throws an `IndexError` that names the row and column when the file does not read. `POST /api/relink` applies it to the `design-index.csv` of every other backlog, and also to the changing backlog's own file, because no screen holds that file: once per change list, so only when the request has no `only` list or `only` names the backlog itself (the retry of a failed file; a swap of two IDs would otherwise be applied twice).

`viewer/shared/review/review.ts` and `viewer/shared/backlog/proposals.ts` hold the review-suggestion and proposed-story logic. The proposal writer's `proposal-input.js` and the review skill's `backlog-checks.js` live in their skill folders in `toolkit/skills/`, not here.

The review Fields include `Backlog` and `Story`, and the Actions include `move` and `delete`. A `Backlog`/`move` row names the reviewed backlog as Current and the target as Suggested; a `Story`/`delete` row has the story's Title as Current and is always `confirm`; a `Backlog`/`add-story` row puts a split's new story in another backlog. `validateFindings` and `fillCurrent` take an optional `dataFolder` (`{ backlog, others: [{ name, stories }] }`) and then accept a `Depends On` link to another backlog's story and check a move's target; both reject a `move` or `delete` row for a frozen story. `suggestionState` takes an optional list of the data folder's backlog names, so a move whose target is gone reads as stale. `applySuggestions` refuses a unit holding a `move`, a `delete` or a `Backlog` row, and `acceptAll` leaves such units open; the portal applies them itself (a move through the Migrate flow, a delete through the editor's delete). `applySuggestions` takes an optional set of the other backlogs' codes (`otherCodes`), so a cross-backlog `Depends On` link is not refused as missing. `splitAcrossBacklogs({ source, targets, rows, headers, initials })` applies a split whose new stories go to other backlogs: it places each remote story as `migrateStories` does (through the shared `placeAfterEpic` in `proposals.ts`) and resolves the group's links to the final codes.

`moveReviewRows(source, target, codes)` in `review.ts` is the review half of a migration. It takes the open units of the stories in `codes` (their codes in the source backlog) out of the source rows and appends them to the target rows, and returns `{ source, target, moved, indexes }`: the source rows without them, the target rows with them, how many rows moved, and the moved rows' positions in the source rows (so a live review can drop them with `useReview.remove`). A split moves whole, applied and dismissed rows stay, and a Group name the target already uses becomes the first free `<name>-<n>`. The rows keep their IDs as written: the relink that follows the migration renames them in the target's file, in the same step that moves the story links.

`moveDesignRows(source, target, codes)` in `design-index-csv.ts` is the design half of a migration, and the design rows follow their story the same way. It takes the rows of the stories in `codes` out of the source's `design-index.csv` rows and appends them to the target's, with the same `{ source, target, moved }` result and the same rule that the rows keep their IDs as written until the relink renames them. The Migrate flow reads both `design-index.csv` files, moves the target's own rows with the target's renumber first, writes the target's file after the target backlog and its review file (creating it when the target has none), then writes the open backlog's file without the moved rows, and only then changes the open backlog. A story without rows writes neither file, and the canvas link stays on each row.

## Lexicon module

`viewer/shared/lexicon/lexicon.ts` handles the data folder's one lexicon, `<data folder>/lexicon.csv`, which every backlog shares. It is a CSV with `Term`, `Part of`, `Definition`, `Avoid` and `Notes`, where `Avoid` is `;`-separated and unknown columns round-trip in `cells`. It has `parseLexicon` and `composeLexicon`, and it holds the term rules in one place for the Lexicon tab and the writer script:

- Names are unique, ignoring case.
- A definition is required.
- `Part of` must name a term, with no self reference and no cycle.
- An `Avoid` word may not be a term name.
- A term with children cannot be deleted.
- A rename rewrites its children's `Part of`.

Only problems a change introduces are refused, so an old problem in a hand-edited file never blocks an unrelated save. `applyTermItems` is the writer's add step, and it refuses a term that exists. The suggestion rules are in `viewer/shared/lexicon/lexicon-suggestions.ts`. `viewer/shared/lexicon/lexicon-merge.ts` holds the one-off merge of per-backlog lexicons from earlier versions: `planMerge` lists the conflicts, warnings and counts with a fingerprint of the sources, and `applyMerge` builds the two shared files only when every conflict has a chosen version (see [Data Folder](Data-Folder.md#the-shared-lexicon)).

## Document modules

`viewer/shared/docs/` holds the logic for the Markdown reports of the Document editor. `viewer/shared/docs/placeholders.ts` has `findPlaceholders(text)`, which returns each placeholder's position (`index`), text and `kind`: `tbc` for the literal `[TBC]`, and `named` for a capital letter followed by capitals, digits, `_` or `-` inside angle brackets, such as `<DEV1>`. It is shared so that placeholders are found once for everything that needs them. It takes plain text, so the caller leaves out code and link text.

The rendering is in `viewer/frontend/src/tools/docs-editor/`. `report-markdown.ts` exports `ReportMarkdown`, which renders a report with `react-markdown` and `remark-gfm`, and `buildOutline`, which lists its headings with the ids of the rendered ones. Both run the plugins in `remark-plugins.ts`, one of which calls `findPlaceholders` on each text node outside links. An image is written out as its description and address, so the browser requests nothing.

HTML parsing is switched off, by disabling the parser's `htmlFlow` and `htmlText` rules. To a Markdown parser `<DEV1>` is an HTML tag, so a renderer that skips HTML would drop it, and a tag alone on a line starts an HTML block that swallows the Markdown below it. With the rules off, all HTML arrives as ordinary text, which also means that no HTML from a report reaches the page. HTML comments and tags such as `<br>` therefore show as text.

### Comments on a report

`viewer/shared/docs/comments.ts` holds the format of the comments file and one function for each action on it. It is pure: the caller passes every id and time. `viewer/shared/skill-support/comments-file.ts` does the file access. `readComments(folder)` reads the file, and `updateComments(folder, action)` reads it, applies one action and writes the result in one synchronous step, so a change that another program made is kept. It writes nothing for a refused action or one that changes nothing. It does not check git, so a caller that must keep the file out of git calls `ensureIgnored` with `inFileFolder` first.

The file is `.doc-comments.json` in the linked folder, one for all its reports, written with indentation as `{ "version": 1, "comments": [...] }`. A missing file means no comments. A file of another version, with a missing field or a wrong type, or that is a link leading outside the folder, is refused as a whole with the code `comments-unreadable` and is never overwritten. The other refusals are `not-open`, `not-yours` and `not-found`.

| Field of a comment | Meaning |
| --- | --- |
| `id` | Random, made by the caller |
| `report` | File name of the report |
| `number` | Highest number in that report plus one. Never renumbered |
| `quote`, `heading` | The selected text as rendered, and the heading above it (`""` when there is none) |
| `before`, `after` | Up to 40 characters of report text on each side of the quote |
| `text` | The comment |
| `status` | `open`, `addressed` or `resolved` |
| `revision` | Goes up by one with every change by the user |
| `createdAt`, `updatedAt` | UTC time |
| `replies` | Each `{ id, author, text, at }`, with `author` `user` or `claude` |

A reply from Claude may also hold `question: true`, or `change: { before, after }`, where `after` is empty when Claude removed the text.

Only an open comment can be edited or deleted. A user's reply opens the comment again, and Claude's replies cannot be changed. Claude's answer makes a comment `addressed` only when it is open and its `revision` is the one Claude read. Otherwise the answer is stored and the status stays, because the user added something that Claude has not read. A question never changes the status, and no answer raises the revision.

### Finding the commented text

`viewer/shared/docs/find-quote.ts` has `findQuote(report, comment)`, which returns where the commented text is now, or `null` when the comment has lost its place. A `ReportText` is the rendered text as one string, with white space between blocks and table cells, and the headings in order, each with the offset in that string where its words start. The returned offsets are in the string as given. `headingAt(report, index)` gives the heading that a new comment stores.

Runs of white space count as one space. The search looks for Claude's last `change.after`, else for `quote`, and an empty `after` means the place is lost. A place counts when the 12 characters before it or after it equal the stored ones. A text of five words or more that occurs exactly once counts without that. Of several places, the one with the most matching neighbor characters wins, then one under the same heading, then the first. The neighbor check keeps a short word from jumping to a look-alike, at the cost that a short quote is lost when the words on both sides of it change.

### Values for placeholders

`viewer/shared/docs/placeholder-values.ts` holds the private values that the user types for a report's placeholders. It is pure: the caller keeps the stored text and passes every id. A **place** is one placeholder at one position in a report, with its offsets in the report's text. The place of a `[TBC]` also has the heading above it, a label, up to 40 characters on each side and the number of places that share its heading and label.

`resolveValues(places, entry)` returns the value of each place, the values without a place, and the entry with its stored places brought up to date. It returns the very entry it was given when nothing changed, so the caller neither renders nor saves again. `countUnfilled`, `countValues` and `privateValuesOf` read an entry. The actions `setValue`, `reassignValue`, `discardValue` and `clearValues` each return a new entry, or the same one when they change nothing. `setValue` removes a value that holds only white space, and `reassignValue` takes only a value without a place and an unfilled place.

One report has one stored entry, `{ "version": 1, "named": [...], "tbc": [...] }`. `readEntry(text)` refuses an entry of another version or with a wrong part as a whole, so the caller can leave it unchanged. `formatEntry` writes it.

| Field | Meaning |
| --- | --- |
| `named[].name` | The placeholder as written, such as `<LEAD>` |
| `named[].value`, `tbc[].value` | The value as typed. Outer white space is left out where it is used |
| `named[].places` | How many places the name filled when last seen |
| `tbc[].id` | Made by the caller |
| `tbc[].place.heading`, `label`, `before`, `after` | Where the `[TBC]` was |
| `tbc[].place.shared` | How many places had that heading and label |
| `tbc[].place.alike`, `order` | How many of those also had the same words on both sides, and which one of them it was |
| `tbc[].place.inReport` | How many places in the whole report had the same words on both sides |

### Which value belongs to which place

A named value belongs to every place of its name. A `[TBC]` has no name, and counting them from the top would move every value below an added one. So each value is matched by what surrounds it, and it gets no place when that does not tell for certain. The words on both sides are compared over 12 characters each, with runs of white space as one space. The steps run in this order for all values:

1. **Same label.** One place has the stored heading and label, and only one had them when the value was stored.
2. **Look-alikes.** Several places share the label, so the words on both sides must fit one place only. Places that could not be told apart keep their order, but only while there are as many of them as before.
3. **Other label.** The words on both sides fit one place in the whole report, and fitted one when the value was stored.

A place takes one value, and an earlier step wins it. When one step gives two values the same place, a value stored with exactly that place takes it, and otherwise neither does. A value without a place keeps its stored place, so it returns when the text does, also after the report was read while it was half written.

### Values in a Word file

The server makes a Word file from the report as written, and the browser writes the values into it, so no value leaves the browser. Pandoc made that file from the Markdown with its own reader, so its placeholders are not always those the viewer shows. An image's description adds text, for example, and a construct that Pandoc reads differently can lose a `[TBC]`. So a value lands on its own place or nowhere. The rules are in `viewer/shared/docs/match-places.ts`, which is pure.

Both sides describe a placeholder by the 12 letters and digits before it and after it, taken from the whole text with the other placeholders left out. Nothing else counts, because white space, quotes, list marks and cell borders differ between the two programs. Footnotes come last on both sides.

| Side | Where the text comes from |
| --- | --- |
| Report | `report-words.ts`: the rendered text without footnote numbers, the links back and the footnotes' heading, and with each image's description |
| Word file | `fill-word.ts`: the paragraphs of `word/document.xml`, then of `word/footnotes.xml` | <!-- docs-check: ignore -->

A named value goes to every place of its name in the Word file, and to none when the file holds the name less often than the report. A `[TBC]` is matched in this order:

1. **By order**, when both sides hold the same number of `[TBC]`. A pair that agrees on both sides counts when the file has as many places with those words as the report. A pair that agrees on one side only counts when neither of the two shares a side with any other place, because a place that only one text holds would shift the order.
2. **By words**, for every other place. The words on both sides must fit one place of the file, and no other `[TBC]` of the report may have them.

Two report places never take the same Word place. A value without a place is reported as `fewer` (a name), `missing` or `alike`, and the page asks before it downloads the file without it. Only filled places are reported.

`fill-word.ts` in the Document editor tool looks for placeholders only outside `w:hyperlink`, outside runs with the code styles `VerbatimChar` and those ending in `Tok` (highlighted code), and outside paragraphs with the style `SourceCode`. It joins the text of a paragraph, so a placeholder split over several runs is found, puts the value into the first piece and takes the rest out of the others. Characters that XML does not allow are left out of a value. It writes only the parts that changed, and every other part of the zip keeps its bytes. The caller passes the functions that read and write XML, which are `DOMParser` and `XMLSerializer` in the browser and `@xmldom/xmldom` in the tests. `generate-result.ts` turns the outcome into the texts of the page, and no value is written into them. <!-- docs-check: ignore -->

### Refusing a private value

`viewer/shared/docs/private-values.ts` has `findPrivateValue(text, values)`, which returns the first match with the value it belongs to, or `null`, and `replacePrivateValue(text, match)`, which writes the placeholder in every place of that value. The longest value is looked for first, and of equally long ones the one given first. A match inside `[TBC]` or inside a placeholder of the given values is not counted, because a value such as `lead` would otherwise refuse the `<LEAD>` that replaced it.

A match ignores letter case, lets any white space stand for white space, and compares both texts in the Unicode form NFC. No letter, digit, underscore or combining mark may touch it. Chinese, Japanese, Korean and Thai characters are an exception on both sides of the border: such a character at the end of a value needs none, and such a character next to a value does not count as touching it. Those scripts write no spaces between words or, in Korean, join particles to a name, so a Latin name inside a Chinese sentence is found too.

## Storage modules

The storage code is described on [Data Folder](Data-Folder.md): `viewer/shared/storage/file-name.ts`, `viewer/shared/storage/backlog-paths.ts`, `viewer/backend/storage/paths.ts`, `viewer/backend/storage/project-config.ts` and `viewer/backend/storage/project-folders.ts`.

## The sync script

`viewer/scripts/sync-skill-logic.ts` writes the shared `viewer/shared/` files and the guidelines into each story skill's `lib/` and `references/`, so an installed skill needs nothing from this repo. `viewer/shared/guidelines/` (`product-backlog.md`, `sprint-points-guideline.md`, `diagram-conventions.md`) is shown in the viewer and copied into the skills. `viewer/shared/guidelines/product-backlog.md` is the single source of backlog standards (epic, feature, story and acceptance-criteria definitions, the 13-point size cap and INVEST), used for both writing and reviewing stories, so the review skill cites it and does not restate it. `viewer/shared/guidelines/sprint-points-guideline.md` covers point sizing benchmarks. `openspec/` stays at the repo root because the OpenSpec CLI looks for it there. The details of the copy are on [Story Skills Internals](Story-Skills-Internals.md).
