# Testing

This page explains how to run the tests of the-toolbox, where they live and how they stay away from real data.

## Test suites

### Viewer checks

Run `npm run lint`, `npm run typecheck`, `npm run build` and `npm test` from the `viewer/` folder (found in `.github/workflows/ci.yml` and `viewer/package.json`). `npm test` runs `node --test` over the `.test.ts` files under `viewer/test/`. The typecheck covers the backend, shared code, scripts, frontend and tests.

### Toolkit checks

Run `python check_toolkit.py` and `python -m pytest` from the `toolkit/` folder (found in `.github/workflows/ci.yml`). Pytest looks in `tests` and `skills` (found in `toolkit/pytest.ini`).

### Story skill and benchmark tests

Run `node --test "toolkit/tests/story/*.test.mjs"` and `node --test "toolkit/tests/benchmark/*.test.mjs"` from the repository root (found in `.github/workflows/ci.yml`). The sensitive-information guard tests in `toolkit/tests/protect/` are run with `node --test toolkit/tests/protect/*.test.mjs` (found in CLAUDE.md, not in CI).

### Live check of the design agents

Run `node toolkit/tests/live/check-design-agents.mjs` from the repository root after you change `ui-designer` or `artboard-reviewer`, or update FigCraft or Claude Code. It makes a small design file under `.scratch/`, lets each agent open, read and render a screen of it, lets `ui-designer` change and save it, and writes per agent whether that worked, and why not, to `.scratch/agents/design-agents.md`. It starts a real Claude Code session, which costs model tokens and takes about a minute, so no suite and no CI job runs it. It needs FigCraft and never opens a real design file.

### Docs check

Run `python scripts/check_docs.py` from the repository root. It checks the wiki against the repo (found in `scripts/check_docs.py`; its own tests are in `scripts/tests/`).

## Where the tests are

- `viewer/test/shared/`, `viewer/test/backend/` and `viewer/test/frontend/`: tests of the shared code, the server and the frontend modules.
- `viewer/test/lint/` and `viewer/test/skill-sync.test.ts`: the folder-boundary rules and the check that the generated story skill copies are up to date.
- `toolkit/tests/`: Python tests of the toolkit's commands, agents and installer, plus `story/`, `protect/` and `benchmark/` folders of Node tests.
- `scripts/tests/`: tests of the docs checker and the wiki builder.

## Test data and isolation

`viewer/test/setup.ts` points the `VIEWER_CONFIG` environment variable at `viewer/test/sample-config.yaml`, so no test reads the real, git-ignored data folder. The sample data is under `viewer/test/sample-data/` (found in `viewer/test/setup.ts`). A test that needs data on its own, run with plain `node --test <file>`, sets `VIEWER_CONFIG` itself (found in CLAUDE.md).

## Checked and unchecked

Read: `.github/workflows/ci.yml`, `viewer/package.json`, `toolkit/pytest.ini`, `viewer/test/setup.ts`, README.md and CLAUDE.md, plus the file list. No command was run while drafting.

- Unchecked: that each command passes on a clean machine.
- Unchecked: that the sensitive-information guard tests pass, because CI does not run them.
- Unchecked: what each test file covers beyond its folder name, because no test body was read.
