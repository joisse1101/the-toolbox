# Tasks

## 1. Archive: the current design section

- [x] 1.1 In `toolkit/commands/jois-code/archive.md`, rewrite the `design.md` bullet of the Wiki layout section: the page holds a `## Current design` section under its title, then each slice's marked block (read-only history that only archive writes), then `## Sources`. Verify: the section names `## Current design` and says the blocks are history.
- [x] 1.2 In step 5 of `archive.md`, map the slice's design decisions to both the slice's block and the `## Current design` table, and say that a flat topic page gets the section directly before its first marked block (or before `## Sources`). Verify: step 5 names `## Current design` in the decisions mapping and in the flat-page bullet.
- [x] 1.3 In step 7 of `archive.md`, add the section rules as the spec says:
  - the section's place, its one-line opening comment and its `| Decision | Why | Source |` table, with keys `<backlog>/<slice> <D id>` copied verbatim and matched as the leading token of the Source cell;
  - archive appends one row per decision whose key is missing, to the first table only, and never edits or deletes a row or other text, on any run;
  - a key held with other text is kept and named in the last report;
  - seeding a page that has blocks and no section, before any block is replaced, from the blocks as they read now, keyed by position against the plan when the counts match, else `<backlog>/<slice> row <n>`;
  - the run-mode contradiction stop does not apply to a row keyed for this slice, and still applies to another slice's or change's row.

  Verify: step 7 holds each rule once, and the contradiction bullet names the exemption.
- [x] 1.4 In `archive.md`, add the run-mode `decisions.md` bullet shapes for appended rows, for seeding and for a kept key; extend the Rules bullet "Never overwrite text you did not show" to say the section is append-only; update the rerun bullet of step 7, step 8c's last report (kept keys and `row <n>` keys) and the Resuming section. Verify: each place names the current design section.
- [x] 1.5 Bump `metadata.version` to the next minor and `metadata.last_updated` of `archive.md`. Verify: `python check_toolkit.py` reports no problem for it.
- [x] 1.6 Extend `toolkit/tests/test_archive_command.py` with tests that pin: the section's place and table header, the append-only rule, prefix matching of the key, the seeding rule with the `row <n>` fallback, the kept-key report and the run-mode exemption. Verify: the new tests pass with `python -m pytest tests/test_archive_command.py` from `toolkit/`.

## 2. Readers and the OpenSpec guidance

- [x] 2.1 Add one line to the managed block of `toolkit/skills/jois-init-docs-templates/openspec-archive-guidance.yml`: a change that alters a design a wiki `design.md` records edits its `## Current design` section, adding the section under the page title when missing, and never edits a slice's marked `archive:` block or a `## Sources` row. Copy the same line into the `jois-init:docs` block of this repo's `openspec/config.yaml`. Verify: `git diff openspec/config.yaml` shows only that line added, and the `jois-init:opsx` blocks are unchanged.
- [x] 2.2 In `toolkit/skills/jois-story-plan/SKILL.md` ("Read the archived slices first"), say to read each page's `## Current design` first and that it wins over a slice block. Bump its version and date. Verify: the paragraph names `## Current design`.
- [x] 2.3 In `toolkit/skills/jois-story-verify/SKILL.md` check 8, say that on a `design.md` page the slice's decisions are compared with `## Current design` first. Bump its version and date. Verify: check 8 names `## Current design`.

## 3. Wiki pages

- [x] 3.1 Update the archive section of `wiki/toolkit/Command-Details.md`: the layout paragraph and the `design.md` paragraph describe the current design section, the append-only rule, the seeding and the run-mode exemption, with the reason for each. Verify: the page names `## Current design` and `row <n>`.
- [x] 3.2 Add the current design line to the OpenSpec guidance bullet of `wiki/toolkit/Docs-Setup.md`, changing nothing else on the page. Verify: `python scripts/check_docs.py` passes.

## 4. Live test and whole-change checks

- [x] 4.1 Test archive live in the sample's mock repo, as `CLAUDE.md` describes. Install `jois-code` at project scope only and check which copy the session loads. Run each case headless with Claude started in `.scratch/mock-app`, and give the answers in the prompt. Verify:
  - first archive: build at `validated`, archive in run mode, and `wiki/Streaks.md` holds `## Current design` before the block, with one row per decision of the slice;
  - edit survives: change one row's text and add "changed by" to its Source, mark another `Superseded by ...`, commit that wiki-only change, rerun archive in run mode, and both rows are unchanged with no duplicate key;
  - seeding: build at `archived`, edit one decision row inside the block and commit it, rerun archive, and the section holds the edited text while the block is restored from the plan;
  - `python scripts/check_docs.py` passes in the mock repo after each case, and `node --test toolkit/tests/story/sample-stages.test.mjs` passes in this repo.
- [x] 4.2 Run the project's test commands for the whole change and fix any failures. If `sample-stages.test.mjs` fails because archive's output format changed, stop and ask the user before recording the sample again. Verify:
  - from `viewer/`: `npm test`, `npm run lint` and `npm run typecheck`;
  - from `toolkit/`: `python check_toolkit.py` and `python -m pytest`;
  - `node --test` over `toolkit/tests/story/*.test.mjs`;
  - `python scripts/check_docs.py`.

## Workflow follow-up

- Archive the change with `/opsx:archive`, following the guidance in `openspec/config.yaml`.
- Open the PR with `/jois-git:write-pr`, and note that existing projects get the guidance line on their next `/jois-init:docs` run.
- Tick change 4 in issue 172's Definition of Done once the PR merges.
