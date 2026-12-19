## Why

Change 1 (`sort-wiki-by-audience`) made `/jois-init:docs` sort a wiki into audience, component and layer folders and made the shipped checker enforce that a page's folder, sidebar group and Home heading match. `/jois-code:archive` still writes a new topic as a `wiki/<topic>/` folder of `overview.md`, `reference.md` and `design.md` directly under `wiki/`, and places Home links by a `## Using` heading. In a sorted wiki that output fails the checker: the folder is not an audience, and the sorted Home has `## User guide`, not `## Using`. Until this lands, archive cannot be run in a sorted story-to-code project.

## What Changes

- Archive detects a sorted wiki by one condition: `wiki/Writing-The-Docs.md` has a `##` heading that starts with `Sorting`. It is the same condition the OpenSpec guidance blocks of change 1 use.
- In a sorted wiki, a new topic gets two pages instead of a three-page folder: a user page under `wiki/user-guide/` (what the feature does and how to use it, the `| I want to | Do this |` table) and a contributor page under `wiki/contributing/` (the reference tables, `## Current design`, the marked slice blocks and `## Sources`). Each sits in the component folder that covers its code, as the Sorting section says.
- In a sorted wiki, each new page's sidebar link and Home link go into the group and heading of its folder. A new folder gets a new sidebar group and a new Home heading at the same place in both files. The glossary is a root page: sidebar root block and Home `## About the docs`.
- In a sorted wiki, routing rows follow the checker's rule: one per audience folder that holds a page and one per folder directly under `wiki/contributing/`.
- The glossary entry's "See" link points at the topic's user page, or its contributor page when it has no user page.
- Existing topics are never moved or split: an old `overview.md`/`reference.md`/`design.md` folder or a flat topic page keeps receiving slices where it is, in a sorted wiki too.
- An unsorted wiki is archived exactly as today (folder layout, `Using`/sibling Home rule, routing row per new folder under `wiki/`).
- The jois-init:docs apply guidance names the contributor page as a page that holds archive blocks, and `/jois-story-explore` finds archived slices on contributor pages too.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `code-archive`: new requirements for the sorted layout, sorted navigation and sorted routing rows; the folder layout, sibling navigation, `Using` Home rule and per-folder routing rows apply only to an unsorted wiki; the glossary link and the glossary's place follow the sorted layout.
- `toolkit-init-docs`: the apply guidance line about pages holding archive blocks also names the contributor page.

## Impact

- `toolkit/commands/jois-code/archive.md` (Wiki layout, step 5 map and navigation, glossary, version bump) and `toolkit/tests/test_archive_command.py`.
- `toolkit/skills/jois-init-docs-templates/openspec-apply-guidance.yml`, this repo's `openspec/config.yaml` block (pinned equal by `test_repository_config_block_equals_its_template`) and `toolkit/tests/test_init_docs_openspec.py`.
- `toolkit/skills/jois-story-explore/SKILL.md` (step 1 reads the `## Sources` table of a contributor page too).
- The story-to-code sample keeps its flat, unsorted wiki, so its recorded stages stay valid and are not re-recorded. The live test in `.scratch/mock-app/` covers both the unsorted and a sorted copy.
- This repo's wiki is still unsorted; it is sorted in change 3.

Wiki pages:
- modified wiki/toolkit/Command-Details.md
