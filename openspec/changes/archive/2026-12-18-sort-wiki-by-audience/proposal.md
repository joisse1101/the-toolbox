# Proposal

## Why

A project's wiki drifts into a flat dump, because nothing says where a page goes. The opsx flow has no placement rule, `/jois-code:archive` has its own topic-folder rule that mixes two audiences in one folder, and `scripts/check_docs.py` checks only that each page is linked, never where. This repo's own wiki shows the result: a sidebar of 21 links in one list, a Home grouped three different ways and folders that follow a fourth. Issue #205 tracks the fix in three changes. This is change 1, the standard that both flows read and the check that holds them to it.

## What Changes

- The docs standard page (`wiki/Writing-The-Docs.md`, the managed part) gets a Sorting section. Pages sit in a tree of audience, then component, then layer. The two audience folders are `user-guide/` and `contributing/`. Only `Home.md`, `_Sidebar.md`, `Glossary.md` and `Writing-The-Docs.md` may sit at the root. The sentence that lets a project group Home "another way" goes, so every project gets the same rule. The page kinds drop the three-page topic folder: a topic has one user page and one contributor page.
- The sidebar and Home follow one grammar that mirrors the tree. A bold line is an audience group, a plain bullet without a link is a component or layer group, and indentation is depth. On Home, `##`, `###` and `####` headings are the three folder levels. Root pages sit in an ungrouped block at the top of the sidebar and in a `## About the docs` section on Home.
- **BREAKING** for a project that updates the checker: the shipped `check_docs.py` fails when a page's folder, its sidebar group and its Home heading disagree, when the order differs between the sidebar and Home, when a page sits at the root or deeper than three folders, when a folder name is not lowercase words joined by `-`, or when a first-level folder is not an audience folder. The routing check asks for one `CLAUDE.md` row per audience folder and per folder directly under `contributing/`, instead of one per folder directly under `wiki/`.
- `/jois-init:docs` gets a new step that sorts an existing wiki before the checker is offered. It runs the template's checker read-only against the project, and when the wiki is not sorted it offers a migration. The model proposes each page's new place, and a new script (`migrate/sort_wiki.py` in the template folder, never copied into a project) moves the pages, rewrites every link to them and rebuilds Home and the sidebar. All of it is shown as one diff on one question.
- The sorting-dependent parts wait for a sorted wiki. These are the checker and its test, the docs standard block and the `CLAUDE.md` routing block. After a no to the migration they are reported `skipped` and the project keeps its old checker, so no check goes red and no GitLab pre-push hook blocks a push.
- The starter `Home.md` and `_Sidebar.md` take the new shape, with `## User guide`, `## Contributing` and `## About the docs` on Home and the matching groups in the sidebar. The link append for `Writing-The-Docs.md` places it in the root block of each file, not under Contributing.
- The OpenSpec proposal, tasks, apply and archive blocks place pages by the Sorting section when the docs standard page has one. A docs task that adds a folder also adds its sidebar group, its Home heading and, where the routing rule asks, its row.
- `/jois-init:contributing` places its sidebar link inside the `**Contributing**` group when no page directly in the contributing folder is linked yet. Before, it went after the last link of the file, which the new checker would reject.
- The one-line report gains a `wiki sort` field.

## Capabilities

### New Capabilities

None. The sorting standard is part of the docs setup that `toolkit-init-docs` already owns.

### Modified Capabilities

- `toolkit-init-docs`: adds the sorting standard, the sidebar and Home grammar, the sorting checks, the migration step and its gating. Changes the nested layout, the starter pages, the routing-row rule, the docs standard page, the link append, the OpenSpec rules and the report.
- `toolkit-init-contributing`: the sidebar and Home links of a contributor page go inside the Contributing group and section, including when that group holds no link yet.

## Impact

- Code: `toolkit/commands/jois-init/docs.md`, `toolkit/commands/jois-init/contributing.md`, and in `toolkit/skills/jois-init-docs-templates/`: `scripts/check_docs.py` and its test, `wiki/Home.md`, `wiki/_Sidebar.md`, `wiki/Writing-The-Docs.md`, the four `openspec-*.yml` blocks, `claude-md-routing.md`, `claude-md-routing-gitlab.md`, `SKILL.md` and a new `migrate/` folder with `sort_wiki.py`. Also `check/check_init.py` if its file list changes.
- Tests: `toolkit/tests/test_init_docs_command.py`, `test_init_docs_openspec.py`, `test_init_contributing_command.py`, `test_init_block_check.py` and a new `test_sort_wiki.py`. The template tests under `toolkit/skills/jois-init-docs-templates/scripts/tests/` also change.
- This repo's `openspec/config.yaml` gets the four new OpenSpec blocks, because `test_init_docs_openspec.py` requires the repo's blocks to equal the templates. The new wording is conditional on a Sorting section, so it asks nothing this repo's wiki cannot do yet.
- Not in this change: this repo's own `scripts/check_docs.py`, `wiki/Writing-The-Docs.md` managed block, `CLAUDE.md` routing block, and the move of its pages. They stay on the old version until change 3 runs the new command here, which is the real migration test. The `project-wiki` spec (one routing row per top-level folder) also changes in change 3.
- Known gap until change 2: `/jois-code:archive` still writes a three-page topic folder and still looks for a Home heading that starts with `Using`. In a migrated project the new checker rejects that folder, so do not reinstall the toolkit in a sorted story-to-code project until change 2 lands.
- Published wiki page names change for every moved page, because the builder names each page by its folder path. Old links to the published wiki break after the next publish.

Wiki pages:
- modified wiki/toolkit/Docs-Setup.md
