# Tasks

## 1. Templates: the four OpenSpec blocks

- [x] 1.1 Add `toolkit/skills/jois-init-docs-templates/openspec-proposal-rules.yml` and `openspec-tasks-rules.yml`, each a `jois-init:docs` begin line, one-line quoted entries indented four spaces, and an end line, holding the proposal rule of design D4 and the tasks rule of D5 (one idea per entry). Verify: each file holds its markers once and every entry is one `- "..."` line.
  result: grep check -> markers once each, every entry one `- "..."` line
- [x] 1.2 Add `openspec-apply-guidance.yml` (six-space indent) with the `## Current design` rule and the `wiki/Writing-The-Docs.md` line moved from the archive template (D7), and rewrite `openspec-archive-guidance.yml` as the check and the older-change fallback of D6. Verify: the archive template no longer says `## Current design` and the apply template does.
  result: archive template names `## Current design` only in the older-change line; apply template holds the rule
- [x] 1.3 List the three new files in the Contents of the template folder's `SKILL.md` and bump it to 1.6.0 with today's date. Verify: `python check_toolkit.py` from `toolkit/` reports no problem.
  result: `python check_toolkit.py` -> toolkit check passed
- [x] 1.4 Add `toolkit/tests/test_init_docs_openspec.py` that pins the four templates: markers once each, one quoted line per entry, the indent per list, and the phrases the spec scenarios name (`Wiki pages: none`, `added`, `modified`, `removed`, "any final test or integration-check task", `python scripts/check_docs.py`, `## Current design`, `wiki/Writing-The-Docs.md`, archive nothing on a failure, the older-change path). Verify: `python -m pytest tests/test_init_docs_openspec.py` from `toolkit/` passes.
  result: `python -m pytest tests/test_init_docs_openspec.py` -> 19 passed
- [x] 1.5 Docs task: modified `wiki/toolkit/Toolkit-Guide.md`, the `jois-init-docs-templates` row names the OpenSpec templates and the `/jois-init:docs` row names the planning rules. Verify: the docs check `python scripts/check_docs.py` passes.
  result: `python scripts/check_docs.py` -> docs check passed

## 2. Init: offer the four blocks as one write

- [x] 2.1 In `toolkit/commands/jois-init/docs.md`, rewrite step 7 by D2, D3 and D8: one diff and one question for the four blocks, blocks identified by their list, an uncommented `rules:` created before `operations:`, each block appended at the end of its list, a non-block list skipped and reported, the parse check with restore, hand-written `wiki/` entries in the archive guidance offered for removal one question each, and those in the rules lists only reported. Verify: step 7 holds each rule once and the step numbers stay 1 to 9.
  result: step headings 1 to 9; `pytest tests/test_init_docs_command.py` -> 58 passed
- [x] 2.2 Update the Markers section (four blocks share one marker text and are told apart by their list), Files without markers (the OpenSpec section template is four blocks), step 8 (markers once per list), the Host section's host-neutral list if needed, step 9's `OpenSpec guidance` field (the mixed value rule), and bump `metadata.version` to 1.8.0 with today's date. Verify: the report examples are unchanged in shape.
  result: `pytest tests/test_init_docs_command.py` -> 58 passed; report examples unchanged, version 1.8.0
- [x] 2.3 Update `toolkit/tests/test_init_docs_command.py`: the version test, and new pins for step 7's rules, the read-back once per list and the report field. Verify: `python -m pytest tests/test_init_docs_command.py` from `toolkit/` passes.
  result: `python -m pytest tests/test_init_docs_command.py` -> 58 passed; `check_toolkit.py` -> passed
- [x] 2.4 Docs task: modified `wiki/toolkit/Docs-Setup.md` (what init writes into `openspec/config.yaml`, why the four blocks are one write, the hand-line handling, re-running) and modified `wiki/toolkit/Task-Recipes.md` (the init steps name the planning rules), and modified `wiki/Writing-The-Docs.md` (pages are written by an OpenSpec docs task, added after the advisor's final review). Write them as `wiki/Writing-The-Docs.md` says. Verify: the docs check `python scripts/check_docs.py` passes.
  result: `python scripts/check_docs.py` -> docs check passed

## 3. This repo's config

- [x] 3.1 Add the four blocks to this repo's `openspec/config.yaml` from the templates: `rules.proposal` before `rules.tasks`, the tasks block after the hand-written final test entry, the apply block after the `jois-init:opsx` apply block, and the archive block replaced. Verify: `openspec list` still runs and `git diff openspec/config.yaml` shows only those blocks.
  result: `openspec list` runs; `git diff openspec/config.yaml` -> 19 insertions, 3 deletions, only the four blocks and the proposal key
- [x] 3.2 Extend `toolkit/tests/test_init_docs_openspec.py` with a test that each block of this repo's config equals its template, ignoring indent and line endings, and that the hand-written final test entry still comes first in `rules.tasks`. Verify: `python -m pytest tests/test_init_docs_openspec.py tests/test_apply_guidance.py` from `toolkit/` passes.
  result: `python -m pytest tests/test_init_docs_openspec.py tests/test_apply_guidance.py` -> 28 passed
- [x] 3.3 Docs task: modified `wiki/Workflow.md`, the OpenSpec section says that a proposal lists its wiki pages, each group carries its docs task and archive checks the work. Verify: the docs check `python scripts/check_docs.py` passes.
  result: `python scripts/check_docs.py` -> docs check passed

## 4. Live runs and whole-change checks

- [x] 4.1 Test init live with headless `claude -p --model sonnet` sessions told to follow the project copy of `docs.md`, with answers in the prompt, in mock repos under `.scratch/`: a fresh opsx repo, and one whose config holds a hand-written archive `wiki/` line beside an older managed block and a hand-written `rules.tasks` entry. Verify: the blocks land once each in the right lists, the hand `rules.tasks` entry stays first, the hand archive line is offered for removal, a re-run reports `unchanged`, and the YAML parses.
  result: fresh mock: report `OpenSpec guidance: added`, four blocks once each in their lists, `openspec list` parses, docs check passes; mock with a hand archive line, an older managed block and two hand `rules.tasks` entries: hand archive line offered and removed, the `wiki/` tasks entry only named, hand entries kept first, `OpenSpec guidance: replaced`; re-run on a set-up copy: every field `unchanged`, no diff
- [x] 4.2 In the fresh mock repo, run one small opsx change through propose and archive with headless sessions. Verify: the proposal's Impact ends with a "Wiki pages" list, `tasks.md` has a docs task before the final test task, and the archive session checks the docs work instead of writing it (and stops naming the gap when a listed page is missing).
  result: headless propose: Impact ends with a Wiki pages list (added overview page, modified Home, sidebar, CLAUDE.md), tasks put the docs task in group 2 before the final test task 3.1; archive with the docs task undone stopped, named the missing page and unticked task, wrote nothing; after the docs task, archive checked added/modified pages, ticked tasks and the docs check, then archived and wrote no wiki page
- [x] 4.3 Run the project's test commands for the whole change and fix any failures. Verify: from `viewer/`: `npm test`, `npm run lint`, `npm run typecheck`; from `toolkit/`: `python check_toolkit.py` and `python -m pytest` through `toolkit/.venv`; `node --test` over `toolkit/tests/story/*.test.mjs`; `python scripts/check_docs.py`; `openspec validate --specs`.
  result: npm test 764 passed; lint exit 0; typecheck exit 0; check_toolkit passed; pytest 913 passed; node --test story 659 passed; check_docs passed; openspec validate --specs 57 passed
