# Tasks

## 1. Scripts

- [ ] 1.1 In `toolkit/skills/jois-story-plan/bundle-artboard.mjs`, copy the stylesheets and images a board loads by a relative path, as D1 and D2 of design.md say: resolve each path from the board's own folder, copy it once as `design-system.<path with - for />`, rewrite the reference, scan each copied stylesheet, and exit 1 when two paths give one name. Update the header comment. Add made-up fixtures in a new folder `toolkit/tests/story/fixtures/canvas-files/`, so the listing test of `fixtures/boards/` stays as it is, and one test per scenario of "The bundle script includes the canvas files a board links" plus the name clash in `toolkit/tests/story/bundle-artboard.test.mjs`. Verify: `node --test toolkit/tests/story/bundle-artboard.test.mjs` passes.
- [ ] 1.2 In the same script, print `missing canvas file: project/<path>` for each stylesheet or image that is not saved, and `components not shown: <names>` for the `<x-import>` tags of a board that loads a script of the canvas, as D3 and D4 say. Add a test per scenario of "The bundle script names what is missing". Verify: `node --test toolkit/tests/story/bundle-artboard.test.mjs` passes.
- [ ] 1.3 In `toolkit/skills/jois-story-plan/write-diagram.mjs`, keep every file of `designs/` whose name up to the first dot is `design-system`, and update the header comment. Add a test beside the `design-system.css` one in `toolkit/tests/story/write-diagram-design.test.mjs`. Verify: `node --test toolkit/tests/story/write-diagram-design.test.mjs` passes.

## 2. Callers

- [ ] 2.1 In `toolkit/skills/jois-story-plan/SKILL.md`, "Save the design copies", add the step that fetches each `missing canvas file:` the canvas's file list holds into `.scratch/artifacts/<path>`, runs the script once more, bundles one canvas at a time, and flags a copy that still has a leftover. Name the `design-system.*` files in the description of `designs/` and in the commit rules. Set `version` to 2.3.0 with today's `last_updated`. In `toolkit/agents/task-applier.md`, say that a copy links `./design-system.css` and any other `design-system.*` file in its folder. Update `toolkit/tests/story/plan-skill.test.mjs`. Verify: `node --test toolkit/tests/story/plan-skill.test.mjs` passes.
- [ ] 2.2 In `toolkit/commands/jois-git/write-issue.md`, step 5, add the same fetch into `.scratch/<name>-design/raw/<path>` and the second run before the exit code is final, zip every file the script wrote, list them in step 7, and use the `components not shown:` names to describe a gap. Set `version` to 1.7.0 with today's `last_updated`. Update `toolkit/tests/test_write_issue_command.py`, the version test included. Verify: `python -m pytest toolkit/tests/test_write_issue_command.py` passes with the project's `.venv`.
- [ ] 2.3 Docs task: modified wiki/contributing/toolkit/Command-Details.md, modified wiki/user-guide/viewer/Story-Skills.md, modified wiki/user-guide/Story-To-Code.md. Describe the fetched canvas files, the `design-system.*` names and the live components that cannot be exported, and correct the sentence that says the command fetches no missing file because no path serves it: that holds for `/_blob/` files and the runtime only. Verify: `python scripts/check_docs.py` passes.

## 3. Final check

- [ ] 3.1 Run the project's test commands for the whole change and complete any fixes the failures need. Verify: `cd toolkit; python check_toolkit.py; python -m pytest`, `node --test <abs>/toolkit/tests/story/*.test.mjs` and `python scripts/check_docs.py` all exit 0.

## Workflow follow-up

- The user reinstalls `jois-story-plan`, the `task-applier` agent and the `jois-git` commands before the change reaches other projects.
- The user runs `/jois-git:write-issue` once on a canvas that has its own stylesheets, because the automated tests use made-up files only.
