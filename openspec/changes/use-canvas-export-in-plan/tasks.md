# Tasks

## 1. The scripts that handle design copies

- [x] 1.1 In `read-diagrams.mjs`, look up each artboard's copy in `designs/<canvas>/` first, then directly in `designs/` (design D5), and name the canvas when two hold the same stem. Update the comment at the top. Verify: tests in `toolkit/tests/story/read-design-copies.test.mjs` cover each scenario of "Each design link maps to one saved copy" and "The slice read script reports the design copies".
- [x] 1.2 In `write-diagram.mjs`, remove through its record a pack whose canvas no `Design` line names, and keep a file that no record lists (design D5). Verify: tests in `toolkit/tests/story/write-diagram-design.test.mjs` cover a dropped canvas, a kept user file and a slice with older copies.
- [x] 1.3 In `canvas-export.mjs`, add an option to `pack` that removes the older copies of the packed screens directly in `designs/`, and the `design-system.*` files once no older copy is left. Verify: a test covers the scenario "Slice redrawn" and keeps a user's own file.
- [x] 1.4 Check that `remove-working-files.mjs` backs up, deletes and restores files in folders below `designs/`, and fix it when it does not. Verify: a test in `toolkit/tests/story/remove-working-files.test.mjs` with `designs/mock-pages/_runtime/support.js` passes for delete and restore.

## 2. The ignore block

- [x] 2.1 In `viewer/shared/skill-support/plans-files.ts`, drop the `.dc.html` line and its comments, and update `viewer/shared/guidelines/plans-files.md`. Run `node viewer/scripts/sync-skill-logic.ts` for the generated copies. Verify: tests in `viewer/test/shared/plans-files*.test.ts`, `toolkit/tests/story/print-gitignore.test.mjs` and `plans-files-writers.test.mjs` cover the three scenarios of "The block lets the packed design copies into git", and `git status` shows only the expected generated copies.
- [x] 2.2 Docs task: modified wiki/contributing/viewer/architecture/Data-Folder.md. Describe the folder per canvas, its record and the changed block. Verify: `python scripts/check_docs.py` passes.

## 3. The plan skill and its reader

- [x] 3.1 In `toolkit/skills/jois-story-plan/SKILL.md`, add the export to "Find the design" (design D1 to D3): check for a current zip, make the folder, give the link, steps and path, ask, accept, pack and check. Cover two canvases, a missing or wrong zip, no tool that lists files, and planning without an export. Allow the script and the `mkdir` in `allowed-tools`. Verify: `toolkit/tests/story/plan-skill.test.mjs` asserts each step.
- [x] 3.2 In the same file, name problems at the checkpoint and before the yes, replace "Save the design copies" with the pack step, and update "What you never open", "Commit the plan files" (staging, the older ignore line, the commands to commit later) and "Close the run". Remove every mention of `bundle-artboard.mjs`. Bump the version. Verify: the test file asserts the new texts and that no old one is left.
- [x] 3.3 In `toolkit/agents/slice-reader.md` and `viewer/shared/guidelines/reading-sources.md`, read boards from the pack, and keep the download only for a board with no pack. Update `viewer/shared/guidelines/design-conventions.md` where it describes the copies, then run the sync script. Verify: `python -m pytest toolkit/tests/test_plan_agents.py` passes with updated assertions, and `git status` shows only the expected generated copies.
- [x] 3.4 Docs task: modified wiki/user-guide/viewer/Story-Skills.md, modified wiki/user-guide/Story-To-Code.md, modified wiki/contributing/toolkit/Command-Details.md. Describe the export step with its clicks, when it is asked for again, what is committed, that an older `.gitignore` block needs no change, and that slices planned earlier keep their copies until a redraw. Verify: `python scripts/check_docs.py` passes.

## 4. The agents that build and check

- [x] 4.1 In `toolkit/agents/task-applier.md`, `code-validator.md` and `ui-reviewer.md`, describe a packed screen and its record (design D7), and keep the text for older copies. Update `toolkit/commands/jois-code/validate.md` and `apply.md` where they describe a copy. Verify: `python -m pytest toolkit/tests/test_task_applier.py toolkit/tests/test_ui_reviewer.py toolkit/tests/test_validate_command.py` passes with assertions for the record, the local server and the source.
- [x] 4.2 Docs task: modified wiki/contributing/toolkit/Task-Agent.md. Describe the packed screens and the record for the three agents, and correct the sentence that says the checkout lacks a git-ignored `designs/` folder. Verify: `python scripts/check_docs.py` passes.

## 5. Whole change

- [ ] 5.1 Try the flow with mock data under `.scratch/`: in a mock git repo with the new block, take the made-up export, accept it, pack it into a working folder and into a slice, read the slice, and stage and commit the files as the skill says. Then do the same with the older block, and with a block followed by `*.dc.html`. Verify: the first two commits hold every file of the pack, a fresh `git worktree` of the first passes the browser check, and the third run finds the ignoring line with `git check-ignore -v`.
- [ ] 5.2 Run the project's test commands for the whole change, the independent suites at the same time, and fix what fails. Verify: `python toolkit/check_toolkit.py`, `python -m pytest toolkit`, `node --test toolkit/tests/story/*.test.mjs`, and from `viewer/` `npm run lint`, `npm run typecheck` and `npm test` all pass.
