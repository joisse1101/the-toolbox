# Repository layout

This page explains what the-toolbox is and where its files live, so a contributor can find the right folder.

## What the project is

The README says two separate things live here: a backlog viewer in `viewer/` and a set of Claude skills, commands and rules in `toolkit/` that you install and use anywhere (found in README.md). The viewer's frontend is a React page built with Vite, and its local server uses Node built-ins only (found in README.md).

## Top-level folders

- `viewer/`: the backlog viewer, in `viewer/frontend/`, `viewer/backend/`, `viewer/shared/`, `viewer/scripts/` and `viewer/test/` (found in README.md). The packages and lock file are `viewer/package.json` and `viewer/package-lock.json`.
- `toolkit/`: the reusable skills, commands, rules and agents with an installer (found in `toolkit/README.md`). Its subfolders are `toolkit/skills/`, `toolkit/commands/`, `toolkit/rules/`, `toolkit/agents/`, `toolkit/install/`, `toolkit/protect/`, `toolkit/benchmark/`, `toolkit/sample/` and `toolkit/tests/`. Assumed: each holds what its name says, apart from the installer and the protect guard, which the README and CLAUDE.md name.
- `wiki/`: the docs, written as nested pages. They are the source of truth (found in CLAUDE.md).
- `openspec/`: specs and change history, which must stay at the root for the OpenSpec command line (found in README.md). It holds `openspec/specs/`, `openspec/changes/` and `openspec/config.yaml`.
- `scripts/`: the docs checker `scripts/check_docs.py`, the wiki builder `scripts/build_wiki.py` and their tests in `scripts/tests/`.
- `bin/`: small launchers that go on the user's PATH, such as `bin/jois-protect.cmd`. A launcher holds no logic (found in CLAUDE.md).
- `.github/`: the workflows in `.github/workflows/` and `.github/dependabot.yml`.
- `.claude/`: project settings for Claude Code, in `.claude/settings.json`.

## Root files

- README.md: the overview, the run commands and a layout table.
- CLAUDE.md: guidance for Claude Code, with the commands, the folder rules and a routing table to the wiki.
- `.mcp.json`: Assumed: the project's tool-server settings for Claude Code; the file was not read.
- `.gitattributes` and `.gitignore`: line-ending rules and ignored paths (found in CLAUDE.md and .gitignore).

## The wiki

The pages sit in `wiki/` as nested topic folders, and the project's wiki on GitHub is a one-way copy that the workflow `.github/workflows/wiki-publish.yml` publishes. Edit only `wiki/`, never the copy (found in CLAUDE.md). `scripts/check_docs.py` checks the pages, and `.github/workflows/docs-check.yml` runs it on pull requests. The page standard is [Writing the docs](../Writing-The-Docs.md).

## Specs

Changes are managed with OpenSpec (found in CLAUDE.md). Specs are in `openspec/specs/`, change proposals in `openspec/changes/`, and the project's OpenSpec settings in `openspec/config.yaml`.

## Generated and ignored folders

Git ignores these (found in .gitignore): the real viewer data folder (under viewer, `data`), the viewer's config file `viewer.config.yaml`, `node_modules`, the frontend build output folder `dist` under `viewer/frontend/`, `.trees`, `.scratch`, `.venv` and the Python and pytest caches. Assumed: `npm start` or `npm run build` creates the `dist` folder, because the README says the frontend builds into it.

## Config and dependency files

- `viewer/package.json` and `viewer/package-lock.json`: the viewer's scripts and pinned packages.
- `viewer/tsconfig.base.json`, `viewer/tsconfig.node.json` and `viewer/eslint.config.mjs`: the type-check and lint settings.
- `viewer/viewer.config.example.yaml`: an example of the optional project config.
- `toolkit/requirements.txt` and `toolkit/pytest.ini`: the toolkit's Python test requirements and test settings.
- `.github/dependabot.yml`: automatic dependency update settings. Assumed: it covers the viewer's npm packages; only its first lines were read.

## Checked and unchecked

Read: the tracked file list, README.md, CLAUDE.md, `toolkit/README.md`, `viewer/package.json`, `.github/workflows/ci.yml` and .gitignore. No command was run while drafting.

- Unchecked: what is inside each folder beyond one level, because no source file was read.
- Unchecked: the contents of `.mcp.json`, `.claude/settings.json` and `.github/dependabot.yml` beyond its first lines.
