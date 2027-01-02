# Tasks

## 1. Pack screens from a FigCraft file

- [x] 1.1 Add `toolkit/skills/jois-figcraft-convert/pack.mjs`, which writes the picture, page, structure, images and record of the named screens. Verify: tests in `toolkit/tests/story/` cover two screens of a larger file, an unknown screen, a hidden layer, a comment, a claude.ai address and packing twice; those that need FigCraft skip with a message without it. (result: figcraft-pack.test.mjs, 17 passed)
- [x] 1.2 Compare each packed page with its picture and record the result, as design D3 says. Verify: tests cover a matching page, a missing font and no browser tool, and `canvas-export.mjs zip` accepts the pack. (result: figcraft-pack-compare and -replace tests, 9 passed)
- [x] 1.3 Replace an older pack in the same folder, one from a claude.ai export included. Verify: a test shows that only files of the older record are removed. (result: figcraft-pack-compare and -replace tests, 9 passed)
- [x] 1.4 Docs task: modified wiki/user-guide/toolkit/FigCraft.md (what a pack holds) and modified wiki/contributing/toolkit/Command-Details.md. Verify: `python scripts/check_docs.py` passes. (result: docs check passed)

## 2. Planning

- [x] 2.1 Make `read-diagrams.mjs` find a copy `designs/<canvas>/<stem>.html` as well as the older forms. Verify: tests cover all three forms and two canvases with one stem. (result: read-design-copies.test.mjs, 14 passed)
- [x] 2.2 Rewrite the design steps of `toolkit/skills/jois-story-plan/SKILL.md` and the sources of its references (`reading-sources.md`, `drafting.md`, `plans-files.md` in `viewer/shared/guidelines/`), and sync. Verify: the skill's text tests find the pack call and no request for an export. (result: plan-skill, allowed-tools and read-design-copies tests, 87 passed)
- [x] 2.3 Update `toolkit/agents/slice-reader.md`. Verify: `toolkit/tests/test_plan_agents.py` covers reading a pack of each kind and no canvas tool in its list. (result: test_plan_agents.py, 128 passed)
- [x] 2.4 Docs task: modified wiki/user-guide/Story-To-Code.md, modified wiki/user-guide/viewer/Story-Skills.md, modified wiki/contributing/viewer/architecture/Story-Skills-Internals.md. Verify: `python scripts/check_docs.py` passes. (result: docs check passed)

## 3. Issues, building and review

- [x] 3.1 Rewrite the design steps of `toolkit/commands/jois-git/write-issue.md`. Verify: `toolkit/tests/story/commands.test.mjs` finds the pack call, the zip and the scan, and no request for an export. (result: commands.test.mjs passed; test_write_issue_command.py, 33 passed)
- [x] 3.2 Update `toolkit/agents/task-applier.md`, `code-validator.md` and `ui-reviewer.md`, and `toolkit/commands/jois-code/apply.md` and `validate.md`, to use the picture and structure and to keep reading older packs. Verify: their text tests cover both kinds. (result: text tests of the three agents and two commands passed)
- [x] 3.3 Remove `accept` and `status` from `canvas-export.mjs` with the modules and tests only they use. Verify: no file of `toolkit/` or `wiki/` names them, and the converter's tests still pass. (result: no file names them; canvas-export and six figcraft test files, 0 failed)
- [x] 3.4 Docs task: modified wiki/user-guide/toolkit/Task-Recipes.md and modified wiki/contributing/toolkit/Task-Agent.md. Verify: `python scripts/check_docs.py` passes. (result: docs check passed)

## 4. Live test in the mock repo

- [x] 4.1 Build the mock repo at `accepted` in `.scratch/mock-app/` and run design live as design D5 says. Verify: the FigCraft file holds the screens of the streaks stories, `design-index.csv` passes its checker, and the cost is noted. (result: two calls, at most $4.11; `Main` and four `streaks-list-*` screens; the index checker reports no findings)
- [x] 4.2 Run plan, apply and validate live in the same repo. Verify: the slice holds a pack, the app's tests pass, and each user-interface claim has a verdict against its picture. Fix a fault in the skills and run that stage again; stop as blocked above $12 in total. (result: plan $1.84 with all four screens complete, apply $1.56 with 10 tests passed, validate $0.87 with 8 of 8 claims met, each page claim against its named picture; no skill fault found)
- [x] 4.3 Run `/jois-git:write-issue` live up to its draft, and never create the issue. Verify: the draft names the zip, and the zip holds the named screens. (result: $0.34; the draft names `streaks-design.zip`, which holds the picture, page and structure of all four screens; no issue was created)
- [x] 4.4 Run archive, then replace the saved stages from `designed` on with the new results and update the sample's README and build script. Verify: `node --test toolkit/tests/story/sample-stages.test.mjs` passes and no stage holds a claude.ai link or a machine path. (result: archive $0.66, the live test $9.38 in total; 15 tests passed, one of them a new check for private links and paths; the benchmark's cases were updated to the new slice too)

## 5. Whole-change tests

- [x] 5.1 Run the project's tests and fix what fails. Verify: `cd toolkit; python check_toolkit.py; python -m pytest`, `node --test` over `toolkit/tests/story/*.test.mjs` and `toolkit/tests/protect/*.test.mjs`, and in `viewer/` `npm test`, `npm run lint` and `npm run typecheck` pass. (result: all pass; six tests, five of them in the story suite and one in the viewer's, failed while packages were being installed on the same PC, and passed when their three files were run again alone)
