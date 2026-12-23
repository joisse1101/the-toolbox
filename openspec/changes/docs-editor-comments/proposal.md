# Proposal

## Why

The Document editor can show a report, but the reviewer still has to describe each wanted change to Claude by hand. This change lets the reviewer comment on the text and hand all comments to Claude in one go. It is the second of four changes for GitHub issue 222, after `docs-editor-reader`.

## What Changes

- The user selects text in a report and comments on it. The text is highlighted with the comment's number, and a side panel lists the report's comments.
- The user can edit, delete, reply to, resolve and reopen comments. Deleting asks first.
- Comments are saved in `.doc-comments.json` in the linked folder. When the folder is in a git repository, the viewer adds that file to the folder's `.gitignore`.
- When the comments file cannot be read, the report still shows, commenting is off and the file is never overwritten.
- Hand to Claude shows one command to copy, `/jois-doc-comments <report name>`.
- A new toolkit skill, `jois-doc-comments`, reads the open comments of one report, edits the report, and writes back a reply and the changed text, or a question.
- The viewer shows Claude's answers within seconds and marks a comment whose text is gone.
- A comment that is being typed is kept when the report changes on disk.

Out of scope:

- Blocking a comment that holds a private value (`docs-review-comment-error-desktop.html`). No private values exist until `docs-editor-placeholders`, which adds the check together with the Values switch, the Placeholders panel and the unfilled counts.
- Word and PDF, which are `docs-editor-generate`.

## Capabilities

### New Capabilities

- `report-comments`: commenting on a report in the Document editor, storing the comments safely, and showing Claude's answers.
- `doc-comments-skill`: the toolkit skill that handles the open comments of one report.

### Modified Capabilities

- `report-reader`: the viewer may now write the comments file and `.gitignore` in the linked folder. It still never changes a report.

## Impact

- `viewer/shared/docs/` (comment rules and finding quoted text) and `viewer/shared/skill-support/` (reading and writing the comments file, shared by the server and the skill).
- `viewer/backend/server.ts`: new routes under `/api/docs`, the first that write to the linked folder.
- `viewer/frontend/src/tools/docs-editor/` (side panel, comment box, highlights, hand-over dialog), `viewer/frontend/src/shared/api/docs.ts`, and the card text in `viewer/frontend/src/app/HomePage.tsx`.
- `toolkit/skills/jois-doc-comments/` (new) and `viewer/scripts/sync-skill-logic.ts`, which copies the shared logic into it.
- No new dependency and no new config key.
- Rolling back: older code ignores `.doc-comments.json`, so nothing has to be removed.

Wiki pages:
- modified wiki/user-guide/viewer/Document-Editor.md
- modified wiki/user-guide/viewer/Viewer-Guide.md
- modified wiki/user-guide/toolkit/Toolkit-Guide.md
- modified wiki/contributing/viewer/architecture/Portal.md
- modified wiki/contributing/viewer/architecture/Logic-Layer.md
- modified wiki/Home.md
