# Proposal

Depends on: none

## Why

A report holds `[TBC]` and named placeholders such as `<DEV1>` where real names and amounts belong. The reviewer cannot see the report with those values, because writing them into the file could bring them into git. This change shows the values in the page and keeps them only in the browser. It is the third of four changes for GitHub issue 222, after `docs-editor-comments`.

## What Changes

- The side panel gets two tabs, Comments and Placeholders. The Placeholders tab has one field for each named placeholder and one for each `[TBC]`.
- Values are kept in this browser, per report. They are never sent to the server or written to a file.
- A switch in the report's header shows the report with values or with placeholders.
- The report list and the header show how many placeholders are unfilled.
- When an edit of the report removes a placeholder, its value is listed as a value without a place. The user reassigns or discards it, and it is never moved by itself.
- Clear all values removes the values of the open report, after a question.
- A comment, reply or edit that contains a saved value is not saved. The message names the placeholder and offers to write it instead.
- A comment made while values are shown still stores the placeholder as its quoted text.
- A page opened on `127.0.0.1` moves to `localhost`, because a browser keeps separate storage for each address.

Out of scope:

- Word and PDF, which are `docs-editor-generate`.
- One value for the same name in several reports. A named value reaches one report only.

## Capabilities

### New Capabilities

- `report-placeholders`: private values for the placeholders of a report, where they are kept, how they are shown and what happens when a placeholder goes away.

### Modified Capabilities

- `report-reader`: a placeholder may show its value instead of its text.
- `report-comments`: a text that contains a saved value is refused.
- `viewer-navigation`: pages are served on one address.

## Impact

- `viewer/shared/docs/`: new pure modules for the places of placeholders, the values and the check for private values.
- `viewer/frontend/src/tools/docs-editor/`: the panel tabs, the Placeholders panel, the switch, the counts, and the text walk and rendering that show a value in place of a placeholder.
- `viewer/backend/server.ts` and `viewer/backend/storage/report-files.ts`: the redirect, and a stamp for each listed report that changes when its file does.
- `viewer/frontend/src/app/HomePage.tsx`: the card text.
- No new dependency and no new config key.
- Rolling back: older code ignores the values in the browser, so nothing has to be removed.

Wiki pages:
- modified wiki/user-guide/viewer/Document-Editor.md
- modified wiki/user-guide/viewer/Viewer-Guide.md
- modified wiki/contributing/viewer/architecture/Portal.md
- modified wiki/contributing/viewer/architecture/Logic-Layer.md
- modified wiki/Home.md
