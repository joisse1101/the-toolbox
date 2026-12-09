# Tasks

## 1. Routing check in the shipped checker

- [x] 1.1 In `toolkit/skills/jois-init-docs-templates/scripts/check_docs.py`, add the routing check from design.md: one problem per topic folder under `wiki/` that no table row of the root `CLAUDE.md` links, skipped when there is no root `CLAUDE.md`. Add it to `check_docs()` and to the docstring's check list. Verify with `python -m pytest toolkit/skills/jois-init-docs-templates/scripts/tests/test_check_docs.py` once task 1.2 has landed.
- [x] 1.2 In `toolkit/skills/jois-init-docs-templates/scripts/tests/test_check_docs.py`, add one test per scenario of the new requirement in `specs/toolkit-init-docs/spec.md`: new topic with no navigation (three problems), routing row missing only, routing row present with one page of several, nested link counts, bullet and fenced mentions do not count, pages directly in `wiki/`, no root `CLAUDE.md`, broken routing link reported once. Change `_tree()` so its `CLAUDE.md` carries a routing row for the `architecture` topic, so `test_minimal_tree_passes` still passes. Verify that the file passes, and that each new test fails when task 1.1's check is switched off.
- [x] 1.3 Copy the template's `check_docs.py` and `tests/test_check_docs.py` over `scripts/check_docs.py` and `scripts/tests/test_check_docs.py`. Verify with `diff` that each pair is identical and that `python scripts/check_docs.py` prints `docs check passed` for this repo.

## 2. Init command, skill and wiki pages

- [x] 2.1 In `toolkit/commands/jois-init/docs.md`, add a line to step 4 that says what to do when the checker reports `no routing row`: step 6 offers the routing section, and when the user declines it, add one table row per topic by hand. Bump `metadata.version` and `last_updated`. Verify with `python toolkit/check_toolkit.py`.
- [x] 2.2 In `toolkit/skills/jois-init-docs-templates/SKILL.md`, add the routing check to the `check_docs.py` description in Contents. Bump `metadata.version` and `last_updated`. Verify with `python toolkit/check_toolkit.py`.
- [x] 2.3 In `wiki/toolkit/Docs-Setup.md`, add the routing check to the list of what the checker fails on, with the rule for what counts as a row (a table row, any page under the topic, root `CLAUDE.md` only, skipped without one). In `wiki/toolkit/Task-Recipes.md` step 4, add a missing routing row to the failures it lists. Verify with `python scripts/check_docs.py`.

## 3. Whole-change check

- [x] 3.1 Run the project's own test commands for the whole change and complete any fixes the failures need. Verify: `python scripts/check_docs.py`, `python -m pytest scripts/tests` from the repo root, then `python check_toolkit.py` and `python -m pytest` from `toolkit/`.

## Workflow follow-up

- Archive the change with `/opsx:archive` once the pull request is reviewed.
- Change 2 of issue 172 (routing table outside the managed block) starts after this one merges.
