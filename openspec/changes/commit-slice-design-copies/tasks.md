# Tasks

## 1. Files table and ignore block

- [x] 1.1 In `viewer/shared/skill-support/plans-files.ts`, change the `designs/` row to `committed` and `removed by archive`, let `kept()` re-include a committed folder row, add the `designs/*.dc.html` ignore line, and update the header comment. Verify `viewer/test/shared/plans-files.test.ts` and `plans-files-git.test.ts` cover the row, the re-include line, and a mock tree where `a.html` is not ignored and `c.dc.html` is.
- [x] 1.2 Update the table in `viewer/shared/guidelines/plans-files.md`, then run `node viewer/scripts/sync-skill-logic.ts` to refresh the `references/plans-files.md` copies. Verify `viewer/test/shared/plans-files-guideline.test.ts` passes and git shows no further change after a second sync run.
- [x] 1.3 Docs task: modified `wiki/viewer/architecture/Data-Folder.md` (the committed-files summary and the `designs/` entry). Verify with `python scripts/check_docs.py`.

## 2. Plan skill commit step

- [x] 2.1 In `toolkit/skills/jois-story-plan/SKILL.md`, rewrite the "Save the design copies" closing paragraph (the folder is committed except `.dc.html` copies) and the "Ask whether to commit" step: stage clean copies by path, stage a pruned copy's deletion, run the `git check-ignore` check on `designs/`, and handle an older block. Verify with `node --test toolkit/tests/story/plan-skill.test.mjs` after adding assertions for these sentences.
- [x] 2.2 Update `toolkit/tests/story/plans-files-writers.test.mjs` and `toolkit/tests/story/print-gitignore.test.mjs` for the new block, and `sample-stages.test.mjs` plus the sample's saved stages if they pin the ignore block. Verify with `node --test` on those three files.
- [x] 2.3 Docs task: modified `wiki/Story-To-Code.md` (steps 6 and 10 and the "What each stage leaves behind" table) and `wiki/viewer/Story-Skills.md` (the plan section on design copies). Verify with `python scripts/check_docs.py`.

## 3. Validate and apply agents

- [x] 3.1 In `toolkit/commands/jois-code/validate.md` steps 5 and the user-interface group text, use the checkout's copy path when the tested commit tracks it and keep the main-checkout path as the fallback. Verify `node --test toolkit/tests/story/commands.test.mjs` passes with an added assertion.
- [x] 3.2 In `toolkit/agents/task-applier.md`, narrow the rule to forbid artboard files and screenshots outside the slice's `designs/` folder. Verify with `cd toolkit; python check_toolkit.py`.

## 4. Whole-change checks

- [ ] 4.1 Run the project's own test commands for the whole change and fix any failure they show: `cd viewer; npm run lint; npm run typecheck; npm test`, then `cd toolkit; python check_toolkit.py; python -m pytest`, `node --test toolkit/tests/story/*.test.mjs` and `python scripts/check_docs.py`. Verify every command exits 0.

## Workflow follow-up

- Archive the change with `/opsx:archive` after review.
