# Tasks

## 1. Programs and config

- [x] 1.1 Add `pandocPath` and `libreOfficePath` to viewer/backend/storage/project-config.ts, viewer/shared/types.ts and viewer/viewer.config.example.yaml, with the rollback note that `docsFolder` has. Verify by extending viewer/test/backend/project-config.test.ts, run with `node --test --import ./test/setup.ts test/backend/project-config.test.ts` from viewer/: each key read, empty, not text, not absolute, a path that does not exist (accepted), and kept when another key is saved.
- [x] 1.2 Add viewer/backend/storage/programs.ts, which finds the two programs as "Finding a program" in design.md says. Verify with a new test file viewer/test/backend/programs.test.ts on temp folders passed in as PATH and install folders: the order of the search, a relative PATH entry left out, a wrong config path, and nothing found.
- [x] 1.3 Docs task: modified wiki/contributing/setup.md (the two optional programs and how to get Pandoc into a `.venv` for tests). Verify with `python scripts/check_docs.py`.

## 2. Making a file on the server

- [x] 2.1 Add a module under viewer/backend/storage/ that runs Pandoc and LibreOffice as "The Pandoc command", "The PDF command" and "One run" in design.md say. The function that starts a program can be replaced by tests. Verify with a new test file viewer/test/backend/generate-report.test.ts with a small Node script as the stand-in program: the exact arguments, the text on standard input, the exit code and messages of a failure, the time limit (made short), a cancel that ends the process, and no run folder left in any case.
- [x] 2.2 Add `GET /api/docs/programs` and `POST /api/docs/generate` to viewer/backend/server.ts, with the reply types in viewer/shared/types.ts. Verify with a new test file viewer/test/backend/server-docs-generate.test.ts: both formats, the missing header, an unlisted report, a path as the name, another format, each code of design.md, a closed request that stops the program, and a linked folder that is unchanged after every call.
- [x] 2.3 Docs task: modified wiki/contributing/viewer/architecture/Portal.md (the routes, the codes, how a run is started, limited and cleaned up, the config keys). Verify with `python scripts/check_docs.py`.

## 3. Putting values into the Word file

- [x] 3.1 Add viewer/shared/docs/match-places.ts. Verify with a new test file viewer/test/shared/match-places.test.ts: same number and order, an extra `[TBC]` from an image, a missing one, two that look the same, other quotes and white space, a named placeholder with fewer places, and places without a value that are not checked.
- [x] 3.2 Add `fflate` as a dependency and `@xmldom/xmldom` as a development dependency in viewer/package.json, and add the module that reads, changes and writes the Word file. Verify with a new test file viewer/test/frontend/fill-word.test.ts on Word files built in the test: a placeholder in one piece and split over bold and italic pieces, several in one paragraph, a table cell, a footnote, code and link text left as they were, special characters, a control character in a value, the XML declaration kept, and every other part byte for byte the same.
- [x] 3.3 Add a pure function that builds the result of a run for the page: what was filled at how many places, what remains, or which values could not be placed and why. Verify with a new test file viewer/test/frontend/generate-result.test.ts, which also checks that no text for an error holds a value.
- [x] 3.4 Docs task: modified wiki/contributing/viewer/architecture/Logic-Layer.md (how a value finds its place in the Word file). Verify with `python scripts/check_docs.py`.

## 4. The page

- [x] 4.1 Add the client calls to viewer/frontend/src/shared/api/docs.ts and the hook that holds a run, with cancel. Verify with `npm run typecheck` from viewer/, and by adding a test to viewer/test/frontend/private-guard.test.ts that generates both formats with values filled in and checks that no recorded request holds a value.
- [x] 4.2 Build the button and its menu, from `docs-generate-menu-default-desktop.html` and `docs-generate-menu-nopdf-desktop.html`, and the message about a missing Pandoc with Check again, from `docs-generate-link-empty-desktop.html`. Verify with `npm run typecheck` and `npm run lint` from viewer/, and the page check in group 5.
- [x] 4.3 Build the messages of a run, from `docs-generate-run-running-desktop.html`, `docs-generate-run-done-desktop.html`, `docs-generate-run-error-desktop.html` and `docs-generate-fill-error-desktop.html`. Show them opens the Placeholders panel. Verify with `npm run typecheck` and `npm run lint`, and the page check in group 5.
- [x] 4.4 Docs task: modified wiki/user-guide/viewer/Document-Editor.md (make a Word file or a PDF, the two programs and their config keys, values that cannot be placed, images, what is checked and unchecked), modified wiki/user-guide/viewer/Viewer-Guide.md and modified wiki/Home.md (what the tool does now). Extend the Document editor card in viewer/frontend/src/app/HomePage.tsx in the same way. Verify with `python scripts/check_docs.py`.

## 5. Integration

- [ ] 5.1 Start the viewer with a temp config on a made-up folder under .scratch/ and check the pages with the ui-reviewer agent at 1440 px against the seven files named in group 4, and at 390 px for the stacked layout. Tell it the differences that design.md records, and fix what it finds. Use a `pandocPath` that does not exist for the missing state. Verify by the agent's report.
- [x] 5.2 Generate a Word file and a PDF with the real programs through the running viewer, with `pandocPath` set to the Pandoc in `.scratch/pandoc/.venv/` (create it with `python -m venv` and `pip install pypandoc_binary` when it is missing). Use a made-up report with every case of the table "Order and number in the Word file" in the archived reader design, filled values and a remote image. Verify by turning the Word file back into text with Pandoc that each value is at its place and code is unchanged, that LibreOffice opens it, that the PDF holds the placeholders and no value, and that the folder and the system's temp folder hold nothing new.
- [ ] 5.3 Run the project's own test commands for the whole change and complete any fixes the failures need. Verify with `npm run build`, `npm run typecheck`, `npm run lint` and `npm test` from viewer/, `python check_toolkit.py` and `python -m pytest` from toolkit/, `node --test "toolkit/tests/story/*.test.mjs"`, and `python scripts/check_docs.py`.

## Workflow follow-up

- Delete `.scratch/docs-editor-design/` and `.scratch/pandoc/` once this change is merged.
- Issue 222 still describes script rules. Ask the user before changing or closing it.
