# Tasks

## 1. Values and the private-value check

- [x] 1.1 Add viewer/shared/docs/placeholder-values.ts with the format of a stored entry, its check, `resolveValues`, the counts, and one pure function per action (set, reassign, discard, clear), as "Where values are kept" and "Which value belongs to which place" in design.md say. Verify with a new test file viewer/test/shared/placeholder-values.test.ts, run with `node --test --import ./test/setup.ts test/shared/placeholder-values.test.ts` from viewer/: every scenario of "Keep a value on its place" and "Reassign or discard a value without a place", two values for one place, a place that returns, and an entry that is broken or of another version.
- [x] 1.2 Add viewer/shared/docs/private-values.ts. Verify with a new test file viewer/test/shared/private-values.test.ts: whole word, part of a word, letter case, a value with spaces over a line break, a value with characters that are special in a pattern, a value at the start and end of the text, a Chinese name inside a sentence, two values where one holds the other, and the replacement.
- [x] 1.3 Docs task: modified wiki/contributing/viewer/architecture/Logic-Layer.md (the two modules, the stored entry, how a value finds its place). Verify with `python scripts/check_docs.py`.

## 2. Server

- [x] 2.1 Redirect page addresses on `127.0.0.1` to `localhost` in viewer/backend/server.ts, as "One address" in design.md says. Verify by extending viewer/test/backend/server-static.test.ts: path, query and port kept, GET and HEAD, the API and a built file not redirected, and the existing page tests asked on `localhost` with a Host header.
- [x] 2.2 Give each entry of `GET /api/docs` a `stamp` in viewer/backend/storage/report-files.ts and viewer/shared/types.ts. Verify by extending viewer/test/backend/report-files.test.ts: the stamp changes with the content and stays the same without a change.
- [x] 2.3 Docs task: modified wiki/contributing/viewer/architecture/Portal.md (the redirect in the server section, the stamp in the route table). Verify with `python scripts/check_docs.py`.

## 3. Places and rendering

- [ ] 3.1 Add `placesOf(content)` to the tool in viewer/frontend/src/tools/docs-editor/, with the labels of design.md. Verify with a new test file viewer/test/frontend/placeholder-places.test.ts: a table with two and with more columns, a row that starts with a number, a line with a colon, a placeholder first in its line, the cover, equal labels, a footnote, and code and link text left out.
- [ ] 3.2 Show values in `ReportMarkdown` with a last rehype step, and make the walk in report-text.ts read a filled span as its placeholder. Verify by extending viewer/test/frontend/report-markdown.test.ts: values on and off, a value with markup shown as typed, a mark over a filled place and over part of one, its number button kept, the same offsets in both views, and a selection inside a value that gives the whole placeholder.

## 4. Values in the page

- [ ] 4.1 Add the module that reads and writes the entries in `localStorage` and the hook that uses it, with the `storage` event and the fallback to memory. Verify with a new test file viewer/test/frontend/values-store.test.ts on a stand-in for `localStorage`: two reports kept apart, a restart, a refused write, an entry that cannot be read and is not overwritten, and clear.
- [ ] 4.2 Build the two tabs of the side panel and the Placeholders panel with Clear all values, from `docs-fill-panel-default-desktop.html` and `docs-fill-panel-filled-desktop.html`. Choosing a comment in the report opens the Comments tab, and typed replies stay when the tab changes. Verify with `npm run typecheck` and `npm run lint` from viewer/, and the page check in group 6.
- [ ] 4.3 Build the list of values without a place, its message above the report, and Reassign and Discard, from `docs-fill-panel-unplaced-desktop.html`. Verify with `npm run typecheck` and `npm run lint`, and the page check in group 6.
- [ ] 4.4 Build the switch in the report's header, from `docs-fill-panel-filled-desktop.html` (Values) and `docs-fill-panel-default-desktop.html` (Placeholders). Verify with `npm run typecheck`, and the page check in group 6.
- [ ] 4.5 Show the unfilled counts in the report list and the header, from `docs-fill-panel-filled-desktop.html`. Put the choice of which reports to read again in a pure function. Verify with a new test file viewer/test/frontend/unfilled-counts.test.ts: a new stamp, the same stamp, a report that left the list and a failed read.
- [ ] 4.6 Docs task: modified wiki/user-guide/viewer/Document-Editor.md (fill placeholders, the switch, where values are kept and when they seem to vanish, a value without a place, clearing), modified wiki/user-guide/viewer/Viewer-Guide.md and modified wiki/Home.md (what the tool does now), modified wiki/contributing/viewer/architecture/Portal.md (the page's modules). Extend the Document editor card in viewer/frontend/src/app/HomePage.tsx in the same way. Verify with `python scripts/check_docs.py`.

## 5. Refusing a private value

- [ ] 5.1 Check the text in the one function that sends comments, replies and edits, and show the message with Replace in the comment box and in the reply and edit fields, from `docs-review-comment-error-desktop.html`. Verify with a new test file viewer/test/frontend/private-guard.test.ts with a stand-in for `fetch`: each of the four calls is refused without a request, passes after the replacement, and a value of another report is named with its report.
- [ ] 5.2 Add a test to viewer/test/frontend/private-guard.test.ts that fills placeholders, comments on a filled place, replies, edits, reassigns and clears, and checks that no recorded request holds a value. Verify by running that file.
- [ ] 5.3 Docs task: modified wiki/user-guide/viewer/Document-Editor.md (a comment that is refused, and what the check does not find). Verify with `python scripts/check_docs.py`.

## 6. Integration

- [ ] 6.1 Start the viewer with a temp config on a made-up folder under .scratch/ and check the pages with the ui-reviewer agent at 1440 px against `docs-fill-panel-default-desktop.html`, `docs-fill-panel-filled-desktop.html`, `docs-fill-panel-unplaced-desktop.html` and `docs-review-comment-error-desktop.html`, and at 390 px for the stacked layout. Tell it the differences that design.md records, and fix what it finds. Verify by the agent's report.
- [ ] 6.2 On the same folder, fill values, comment on a filled place, change the report on disk, reload, and open the page on `127.0.0.1`. Verify that a search of the folder finds none of the values, and that the values are there after each step.
- [ ] 6.3 Run the project's own test commands for the whole change and complete any fixes the failures need. Verify with `npm run build`, `npm run typecheck`, `npm run lint` and `npm test` from viewer/, `python check_toolkit.py` and `python -m pytest` from toolkit/, `node --test "toolkit/tests/story/*.test.mjs"`, and `python scripts/check_docs.py`.

## Workflow follow-up

- Keep `.scratch/docs-editor-design/` until `docs-editor-generate` is merged, then delete it.
