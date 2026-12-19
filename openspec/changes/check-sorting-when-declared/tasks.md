# Tasks

## 1. Checker declaration rule

- [x] 1.1 In `toolkit/skills/jois-init-docs-templates/scripts/check_docs.py`, make a full run apply the sorting checks (tree, sidebar, Home, topic-folder routing) only when `wiki/Writing-The-Docs.md` has a `##` heading starting with `Sorting` (any case), and otherwise check routing by the old rule (one row per folder directly under `wiki/`), per "Sorting checks follow the docs standard's declaration". Keep `--only sorting` strict. Update the module docstring. Verify: tests in `scripts/tests/test_check_docs.py` cover the four scenarios, and fixtures of the existing sorting tests that run a full check declare the Sorting section.
- [x] 1.2 Docs task: modified `wiki/toolkit/Docs-Setup.md`. Say that a full run checks sorting only when the standard page has its Sorting section, that `--only sorting` always does, and why. Keep every reason the page gives. Verify: `python scripts/check_docs.py` passes.

## 2. Final test run

- [x] 2.1 Run the project's test commands for the whole change and fix any failures. Verify: `cd toolkit; python check_toolkit.py; python -m pytest`, `node --test toolkit/tests/story/*.test.mjs` and `python scripts/check_docs.py` pass.
