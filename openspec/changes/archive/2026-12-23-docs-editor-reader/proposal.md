# Proposal

## Why

Claude writes Markdown reports in a folder, and the reviewer has no comfortable way to read them, comment on them or turn them into a Word file. This change adds the first part of a Document editor to the viewer: link a folder and read its reports. See GitHub issue 222.

## What Changes

- A new tool, the Document editor, opens at `/docs-editor` from a second card on the home page.
- The user links one folder. The viewer lists the Markdown files directly in it and shows the chosen one as rendered Markdown with an outline. It never writes to the folder.
- HTML inside a report is shown as text and never run. `[TBC]` and named placeholders such as `<DEV1>` stay visible and are highlighted.
- An open report reloads by itself when its file changes on disk.
- The home page, the Not Found page and the browser title say "Toolbox" instead of "Backlog planner".
- The first task is a throwaway experiment that checks Pandoc and filling values into a Word file, because two later changes depend on it. It adds no product code.

Out of scope, each planned as its own later change (the shared decisions are in design.md):

- `docs-editor-comments`: comments and the skill that hands them to Claude.
- `docs-editor-placeholders`: private values kept in the browser.
- `docs-editor-generate`: Word and PDF through Pandoc.

This plan differs from issue 222 in one place: custom script rules, their test runs and their screens are dropped. Pandoc with its default settings makes the files instead.

## Capabilities

### New Capabilities

- `report-reader`: linking a folder of Markdown reports, listing them, and showing one safely and up to date.

### Modified Capabilities

- `viewer-navigation`: the Document editor gets an address, the home page lists two tools, and the pages carry the title "Toolbox".

## Impact

- `viewer/frontend/src/tools/docs-editor/` (new), `viewer/frontend/src/app/` (route, home card, titles), `viewer/frontend/src/shared/api/` (client calls), `viewer/frontend/src/shared/style.css` (placeholder colours), `viewer/frontend/index.html`.
- `viewer/backend/`: new `/api/docs` routes, a module that reads the linked folder, and one new optional key in the viewer config, `docsFolder`.
- `viewer/shared/docs/` (new): finding placeholders in text.
- New frontend dependencies: `react-markdown` and `remark-gfm`.
- Rolling back: older code refuses a config with an unknown key, so remove `docsFolder` from `viewer/viewer.config.yaml` first.

Wiki pages:
- added wiki/user-guide/viewer/Document-Editor.md
- modified wiki/user-guide/viewer/Viewer-Guide.md
- modified wiki/contributing/viewer/architecture/Portal.md
- modified wiki/contributing/viewer/architecture/Logic-Layer.md
- modified wiki/_Sidebar.md
- modified wiki/Home.md
