# Proposal

## Why

This repo's wiki is a flat dump: viewer and toolkit pages sit in component folders with no split between the reader who uses a tool and the reader who changes it, so the sidebar and Home list 21 pages in one run. `/jois-init:docs` can now sort a wiki by audience, component and layer, and `/jois-code:archive` writes into a sorted wiki, so this repo can follow its own standard.

## What Changes

- Copy the template's `## Sorting` section into `wiki/Writing-The-Docs.md`, so the repo declares that its wiki is sorted. The rest of the page, including "This project's conventions", is kept.
- Replace `scripts/check_docs.py` and its test with the template's copies, which add the sorting check and the sorted routing rule.
- Move 17 pages with the migration script of `/jois-init:docs` (`sort_wiki.py`), by the map in `design.md`: user pages to `wiki/user-guide/`, contributor pages to `wiki/contributing/`, each under its component folder. The script rewrites the links to them and rebuilds `wiki/_Sidebar.md` and `wiki/Home.md`.
- Add a routing row in `CLAUDE.md` for `wiki/contributing/toolkit/`, and fix the stale `wiki/viewer/` and `wiki/toolkit/` folder names in its routing table.
- Fix the old page paths in files outside `wiki/` that the script does not rewrite, such as code comments and skill text.
- Replace the stale "Edited by hand" comments in Home and the sidebar with the ones the sorted grammar needs.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `project-wiki`: the routing requirement follows the sorted rule (one row per audience folder and per folder directly under `contributing/`), and a new requirement says the wiki is sorted by audience, component and layer.

## Impact

- `scripts/check_docs.py` and `scripts/tests/test_check_docs.py` are replaced by the template's copies.
- `CLAUDE.md`, `README.md`, `toolkit/README.md` and any other file that links an old page path get their links rewritten.
- The GitHub wiki copy changes page names on its next publish, because the builder joins a page's folders into its flat name (`viewer-Viewer-Guide` becomes `user-guide-viewer-Viewer-Guide`). The publisher syncs with `rsync --delete`, so the old pages are removed and none is left behind; links into the published wiki from outside the repo break. No file in the repo links the published wiki by URL.
- Open PR #211 edits `wiki/toolkit/Command-Details.md`, which this change moves, so this change stacks on its branch.

Wiki pages:

- added wiki/user-guide/Story-To-Code.md (moved from wiki/Story-To-Code.md)
- added wiki/user-guide/viewer/Viewer-Guide.md (moved from wiki/viewer/Viewer-Guide.md)
- added wiki/user-guide/viewer/User-Flows.md (moved from wiki/viewer/User-Flows.md)
- added wiki/user-guide/viewer/Story-Skills.md (moved from wiki/viewer/Story-Skills.md)
- added wiki/user-guide/toolkit/Toolkit-Guide.md (moved from wiki/toolkit/Toolkit-Guide.md)
- added wiki/user-guide/toolkit/Install.md (moved from wiki/toolkit/Install.md)
- added wiki/user-guide/toolkit/Rules.md (moved from wiki/toolkit/Rules.md)
- added wiki/user-guide/toolkit/Task-Recipes.md (moved from wiki/toolkit/Task-Recipes.md)
- added wiki/contributing/Workflow.md (moved from wiki/Workflow.md)
- added wiki/contributing/viewer/architecture/Logic-Layer.md (moved from wiki/viewer/architecture/Logic-Layer.md)
- added wiki/contributing/viewer/architecture/Portal.md (moved from wiki/viewer/architecture/Portal.md)
- added wiki/contributing/viewer/architecture/Data-Folder.md (moved from wiki/viewer/architecture/Data-Folder.md)
- added wiki/contributing/viewer/architecture/Story-Skills-Internals.md (moved from wiki/viewer/architecture/Story-Skills-Internals.md)
- added wiki/contributing/toolkit/Command-Details.md (moved from wiki/toolkit/Command-Details.md)
- added wiki/contributing/toolkit/Task-Agent.md (moved from wiki/toolkit/Task-Agent.md)
- added wiki/contributing/toolkit/Docs-Setup.md (moved from wiki/toolkit/Docs-Setup.md)
- added wiki/contributing/toolkit/Benchmark.md (moved from wiki/toolkit/Benchmark.md)
- removed the 17 old paths above
- modified wiki/Writing-The-Docs.md
- modified wiki/Home.md
- modified wiki/_Sidebar.md
- modified CLAUDE.md
