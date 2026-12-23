# Proposal

Depends on: docs-editor-placeholders

## Why

A finished report is handed over as a Word or PDF file. Today the reviewer has to run a converter by hand and then type the private values into the Word file. This change makes both files from the open report with one button. It is the last of four changes for GitHub issue 222.

## What Changes

- A Generate Word button in the report's header, with a menu that offers Word with the user's values and PDF with the placeholders.
- The server makes the Word file with Pandoc, a document converter, and the PDF from that Word file with LibreOffice. Both programs must be installed by the user.
- The browser puts the private values into the Word file as it downloads. No value reaches the server.
- When a value cannot be placed safely, nothing downloads. The page names the places, not the values, and offers the file without those values.
- The page shows that a file is being built, lets the user cancel, and says what was filled in and what is left.
- A missing program is named, with what to do.
- Two optional config keys, `pandocPath` and `libreOfficePath`, name a program that is not found by itself.

Out of scope:

- Script rules, a test run and a Word template. This overrides issue 222.
- Private values in the PDF. The user can save one from the filled Word file.
- Images. Pandoc runs without access to other files or the network, so an image appears as its description.

## Capabilities

### New Capabilities

- `report-generation`: making a Word or PDF file from a report, filling private values into the Word file in the browser, and finding the programs that this needs.

### Modified Capabilities

None. The private values and their places stay as `report-placeholders` describes.

## Impact

- `viewer/backend/`: a new module that finds and runs the two programs, and new routes under `/api/docs`. These are the first routes that run a converter.
- `viewer/shared/docs/`: a pure module that decides which place in the Word file each value belongs to.
- `viewer/frontend/src/tools/docs-editor/`: the button, the menu, the messages, and the module that changes the Word file.
- `viewer/backend/storage/project-config.ts` and `viewer/viewer.config.example.yaml`: the two new keys.
- New dependency `fflate`, which reads and writes zip files in the browser, because a Word file is a zip. New development dependency `@xmldom/xmldom`, so that the tests can run the XML step without a browser.
- Rolling back: older code refuses the new config keys. Delete the `pandocPath` and `libreOfficePath` lines to go back.

Wiki pages:
- modified wiki/user-guide/viewer/Document-Editor.md
- modified wiki/user-guide/viewer/Viewer-Guide.md
- modified wiki/contributing/viewer/architecture/Portal.md
- modified wiki/contributing/viewer/architecture/Logic-Layer.md
- modified wiki/contributing/setup.md
- modified wiki/Home.md
