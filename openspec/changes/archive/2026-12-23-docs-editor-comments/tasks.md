# Tasks

## 1. Comment rules and file

- [x] 1.1 Add viewer/shared/docs/comments.ts with the file format, its check and one pure function per action, as "The comments file" and "Status rules" in design.md say. Verify with a new test file viewer/test/shared/comments.test.ts, run with `node --test --import ./test/setup.ts test/shared/comments.test.ts` from viewer/: every row of the status table, refused edits of Claude's replies, numbers after a delete, a changed `revision`, and text that is broken, of another version or lacks a field.
- [x] 1.2 Give `writeAtomic` in viewer/shared/skill-support/write-atomic.ts an optional hint for its error text and the git-ignore guard an option to write the line to the file's own folder, both with today's behavior as the default. Regenerate the skill copies with `node viewer/scripts/sync-skill-logic.ts`. Verify by extending viewer/test/shared/git-ignore-guard.test.ts and by running viewer/test/skill-sync.test.ts.
- [x] 1.3 Add viewer/shared/skill-support/comments-file.ts, which reads the file and applies one action to it. Verify with a new test file viewer/test/shared/comments-file.test.ts on temp folders: missing file, broken file left as it was, a link to the outside, and a change by another writer between two actions that is kept.
- [x] 1.4 Add viewer/shared/docs/find-quote.ts. Verify with a new test file viewer/test/shared/find-quote.test.ts: text moved down, different white space, a repeated word told apart by its neighbors, a look-alike under the same heading and under another one, a long text whose neighbors changed, and Claude's new and empty text.
- [x] 1.5 Docs task: modified wiki/contributing/viewer/architecture/Logic-Layer.md (the comment modules, the file format and how a quote is found). Verify with `python scripts/check_docs.py`.

## 2. Server

- [x] 2.1 Add the comment routes and `POST /api/docs/open` to viewer/backend/server.ts, with the handlers in a new module under viewer/backend/ and the reply types in viewer/shared/types.ts. Correct the comments in server.ts and report-files.ts that call the folder read-only. Verify with a new test file viewer/test/backend/server-docs-comments.test.ts: each route, the missing header, an unlisted report, a comment that is gone, each refusal code, a broken file left as it was, and reports that are unchanged after every call. Replace the folder opener with a stub in the test, as `setFolderDialog` does for the dialog.
- [x] 2.2 Keep the comments file out of git before each write. Verify in the same test file with temp git repositories: no repository, not ignored, already ignored, tracked, and a folder below the repository's root whose root `.gitignore` stays unchanged.
- [x] 2.3 Change the Purpose in openspec/specs/report-reader/spec.md from "without the viewer ever changing the folder" to "without the viewer ever changing a report". Verify with `openspec validate --specs`.
- [x] 2.4 Docs task: modified wiki/contributing/viewer/architecture/Portal.md (the routes, the refusal codes, the two files the viewer may write in the linked folder). Verify with `python scripts/check_docs.py`.

## 3. The skill

- [x] 3.1 Add `jois-doc-comments` to `SKILLS` in viewer/scripts/sync-skill-logic.ts, create toolkit/skills/jois-doc-comments/ and generate its `lib/`. Adapt the expected files in viewer/test/skill-sync.test.ts, because this skill has no backlog logic. Verify by running that test file.
- [x] 3.2 Add read-comments.mjs and write-answers.mjs. Verify with a new test file toolkit/tests/story/doc-comments-scripts.test.mjs on temp folders: a name with and without `.md` and with spaces, a name with a path, a missing report or comments file, a broken file, a question that waits, a changed `revision`, a deleted comment, and one bad answer among good ones that writes nothing.
- [x] 3.3 Write SKILL.md from "The skill" in design.md and specs/doc-comments-skill/spec.md, with `metadata.version` 1.0.0. Verify with `python check_toolkit.py` from toolkit/, and by adding the skill to toolkit/tests/story/allowed-tools.test.mjs and running it.
- [x] 3.4 Docs task: modified wiki/user-guide/toolkit/Toolkit-Guide.md (the skill's row and the number of skills). Verify with `python scripts/check_docs.py`.

## 4. Highlights and data in the page

- [x] 4.1 Add the client calls to viewer/frontend/src/shared/api/docs.ts and a hook that reads the comments together with the report. Put the notice and the per-report counts in a pure module. Verify with a new test file viewer/test/frontend/comment-notice.test.ts and `npm run typecheck` from viewer/.
- [x] 4.2 Add the function that walks the rendered text and the rehype plugin that wraps ranges in marks, and pass the ranges to `ReportMarkdown`. Verify by extending viewer/test/frontend/report-markdown.test.ts: a range inside one text, over a placeholder, over two list items, in a table cell, two overlapping comments, an image beside the range, and no range, which must render as before.
- [x] 4.3 Move `.confirm-dialog` and `.suggestion-value` from viewer/frontend/src/tools/backlog/backlog.css to viewer/frontend/src/shared/style.css, and add the highlight colors there as tokens for both themes. Verify that a search finds each rule once, and with `npm run build`.

## 5. Commenting in the page

- [x] 5.1 Build the side panel and the comment cards with reply, edit, delete, resolve, reopen, show resolved and resolve all addressed, from `docs-review-reader-default-desktop.html` (no comments yet), `docs-review-reader-commented-desktop.html`, `docs-review-comment-delete-desktop.html` and `docs-review-reader-addressed-desktop.html`. Keep typed text outside the cards. Verify with `npm run typecheck` and `npm run lint` from viewer/, and the page check in group 6.
- [x] 5.2 Build the Comment button and the comment box, from `docs-review-reader-selecting-desktop.html` and `docs-review-reader-changed-desktop.html`. Put the decision of what a reload does to an open box in a pure function. Verify with a new test file viewer/test/frontend/comment-draft.test.ts: text still there, text gone, selected again, another report.
- [x] 5.3 Build the hand-over dialog, the open counts, the notice and the unreadable state, from `docs-review-handover-default-desktop.html` and `docs-review-comments-error-desktop.html`. Put the command text in a pure function with a test for `.md`, `.MD` and a name with spaces. Verify with that test, `npm run typecheck` and `npm run lint`.
- [x] 5.4 Add the sentence about `.doc-comments.json` to the folder screen, as `docs-setup-folder-empty-desktop.html` shows, and extend the Document editor card in viewer/frontend/src/app/HomePage.tsx with commenting. Verify with `npm run typecheck`.
- [x] 5.5 Docs task: modified wiki/user-guide/viewer/Document-Editor.md (comment, hand over, follow up, where comments are kept, a lost place, an unreadable file) and modified wiki/user-guide/viewer/Viewer-Guide.md (what the tool does now). Correct the sentences that say the tool only reads. Verify with `python scripts/check_docs.py`.

## 6. Integration

- [x] 6.1 Run the skill once on a made-up folder under .scratch/, with a project-scope install made by `Install-Toolkit.ps1 -Scope project -Path <that folder> -Skill jois-doc-comments`, never a global one. Use comments that ask for a rewrite, for a missing fact and for a command to be run. Verify that only the report and the comments file changed, and that the viewer shows each answer.
- [x] 6.2 Start the viewer with a temp config on that folder and check the pages with the ui-reviewer agent at 1440 px against the nine files named in group 5, and at 390 px for the stacked layout. Tell it the differences that design.md records, and fix what it finds. Verify by the agent's report.
- [x] 6.3 Run the project's own test commands for the whole change and complete any fixes the failures need. Verify with `npm run build`, `npm run typecheck`, `npm run lint` and `npm test` from viewer/, `python check_toolkit.py` and `python -m pytest` from toolkit/, `node --test "toolkit/tests/story/*.test.mjs"`, and `python scripts/check_docs.py`.

## Workflow follow-up

- Installing the skill globally writes to `~/.claude`, so ask the user first. Until then the copied command works only where the skill is installed.
- Keep `.scratch/docs-editor-design/` until the last of the four changes is merged, then delete it.
