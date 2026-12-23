# Tasks

## 1. Experiment

- [x] 1.1 In `.scratch/docs-editor-spike/` create a `.venv` with `pypandoc_binary` and a made-up report that holds `[TBC]` and named placeholders in sentences, headings, nested lists, table cells and alone on a line. Convert it to Word and find the reader options that keep every placeholder. Verify by listing the text of the Word file and comparing it with the report.
- [x] 1.2 With a throwaway script, compare the order and number of placeholders in the report and the Word file, then fill made-up values, including into a placeholder split over several pieces of text. Verify that the filled file reads back with each value in its place and that LibreOffice, run without a window and with its profile folder inside the spike folder, turns it into a PDF.
- [x] 1.3 Write the answers to the four questions, with the exact Pandoc and LibreOffice options, into design.md under "Experiment results", then remove `.scratch/docs-editor-spike/`. Verify that each of the four questions has an answer and that `openspec validate docs-editor-reader --strict` passes.

## 2. Linked folder on the server

- [ ] 2.1 Add the optional `docsFolder` key to viewer/backend/storage/project-config.ts (validate, load, save with the user's comments kept) and to viewer/viewer.config.example.yaml. Verify with new tests in viewer/test/backend/project-config.test.ts for a missing key, a bad value, a save that keeps comments and other keys, run with `node --test --import ./test/setup.ts test/backend/project-config.test.ts` from viewer/.
- [ ] 2.2 Export a folder check for the linked folder from viewer/backend/storage/project-folders.ts, and add viewer/backend/storage/report-files.ts, which lists the reports of a folder and reads one by name. Verify with a new test file viewer/test/backend/report-files.test.ts on temp folders: letter case, subfolders, sort order, a name with a path, a link to the outside, a missing folder and a file as the folder.
- [ ] 2.3 Add the three `/api/docs` routes to viewer/backend/server.ts and their reply types to viewer/shared/types.ts. Verify with a new test file viewer/test/backend/server-docs.test.ts: unlinked, linked, unreadable, refused folder with the earlier link kept, missing header, refused report name, and a folder whose files are unchanged after every call.
- [ ] 2.4 Docs task: modified wiki/contributing/viewer/architecture/Portal.md (the routes, the `docsFolder` key and the folder rules). Verify with `python scripts/check_docs.py`.

## 3. Placeholders and rendering

- [ ] 3.1 Add viewer/shared/docs/placeholders.ts, which finds the placeholders in a piece of text. Verify with a new test file viewer/test/shared/placeholders.test.ts: `[TBC]`, named ones, several in one text, lowercase tags, web addresses in angle brackets and text with none.
- [ ] 3.2 Add `react-markdown` and `remark-gfm` to viewer/package.json, and under viewer/frontend/src/tools/docs-editor/ the remark plugins that switch HTML parsing off and mark placeholders, plus a pure function that builds the outline with a unique id per heading. Verify with a new test file viewer/test/frontend/report-markdown.test.ts that renders to a string: a script tag, an unsafe link, an image, a placeholder alone on a line above Markdown, placeholders in code and in link text, a table, and two equal headings.
- [ ] 3.3 Docs task: modified wiki/contributing/viewer/architecture/Logic-Layer.md (the new `viewer/shared/docs/` folder and why HTML parsing is off). Verify with `python scripts/check_docs.py`.

## 4. The Document editor page

- [ ] 4.1 Add the client calls for `/api/docs` under viewer/frontend/src/shared/api/, reusing the error handling of `files.ts`. Verify with `npm run typecheck` and `npm run lint` from viewer/.
- [ ] 4.2 Build the folder screens and the Settings tab in viewer/frontend/src/tools/docs-editor/ from the `docs-setup-folder-*` files and the linked-folder part of `docs-setup-settings-empty-desktop.html`, without the script rules. Verify with `npm run typecheck` and `npm run lint`, and the page check in group 5.
- [ ] 4.3 Build the Documents tab (list, outline, report, `?report=` in the address) from `docs-review-reader-default-desktop.html`, leaving out what design.md lists as not yet working, with the placeholder colours as tokens in viewer/frontend/src/shared/style.css. Verify as in 4.2.
- [ ] 4.4 Reload the open report while the page is visible, and the list when the page becomes visible again. Keep the last text when a read fails. Put the decision of what to show after a read in a pure function. Verify with a new test file viewer/test/frontend/report-reload.test.ts: same text, new text, failed read, and success after a failure.
- [ ] 4.5 Add the `/docs-editor` route and the home card, and change "Backlog planner" to "Toolbox" in HomePage.tsx, NotFoundPage.tsx, index.html, the title that BacklogTool.tsx restores and the server's start message. Verify that a search for "Backlog planner" in viewer/ finds nothing, and with `npm run typecheck`.
- [ ] 4.6 Docs task: added wiki/user-guide/viewer/Document-Editor.md (link a folder, read a report, what is shown as text, the reload), modified wiki/user-guide/viewer/Viewer-Guide.md (the second tool and the new title), modified wiki/_Sidebar.md and modified wiki/Home.md (the new page). Verify with `python scripts/check_docs.py`.

## 5. Integration

- [ ] 5.1 Start the viewer with a temp config on a made-up folder of reports. Check the pages with the ui-reviewer agent against `home-default-desktop.html`, `home-notfound-desktop.html`, the three `docs-setup-folder-*` files and `docs-review-reader-default-desktop.html` at 1440 px, and `home-default-mobile.html` at 390 x 844. Tell it the differences that design.md records, and fix what it finds. Verify by the agent's report.
- [ ] 5.2 Run the project's own test commands for the whole change and complete any fixes the failures need. Verify with `npm run build`, `npm run typecheck`, `npm run lint` and `npm test` from viewer/, then `python scripts/check_docs.py`.

## Workflow follow-up

- Keep `.scratch/docs-editor-design/` until the last of the four changes is merged, then delete it.
