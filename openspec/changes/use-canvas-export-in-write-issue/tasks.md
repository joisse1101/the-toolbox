# Tasks

## 1. Zip a pack

- [x] 1.1 Add the `zip <folder> <file>` command to `toolkit/skills/jois-story-plan/canvas-export.mjs`, with an option that allows a replacement (design D3). Verify: one test per scenario of "The export script can zip a pack" passes, and the written zip is read back by the script's own reader.

## 2. The command

- [x] 2.1 In `toolkit/commands/jois-git/write-issue.md` step 5, replace the export items with: the ignore check, the script check, the export folder and its name (design D2), the current-export check, the request that ends the turn, the pack into a new folder, the choice on a problem, and the zip. Reduce `allowed-tools` as design D3 says and bump the version. Verify: `python -m pytest toolkit/tests/test_write_issue_command.py` passes with assertions for each scenario of the new requirements, and none for the old script.
- [x] 2.2 In the same file, update the design block (the server command, the folders, the incomplete screens), the criteria, the secret scan of step 6 and the presentation of step 7. Verify: the same test file asserts the new texts and that the file holds no `bundle-artboard`, `design-system.css` or `raw/`.
- [x] 2.3 In `toolkit/agents/ui-reviewer.md`, say that the design zip of an issue holds folders and a record, and keep the text for older flat zips. Verify: `python -m pytest toolkit/tests/test_ui_reviewer.py` passes.
- [x] 2.4 Docs task: modified wiki/contributing/toolkit/Command-Details.md, modified wiki/user-guide/toolkit/Toolkit-Guide.md, modified wiki/user-guide/toolkit/Task-Recipes.md. Describe the export steps of `write-issue`, the reuse of an export, the choice on a problem and the local web server, and remove the description of the older script. Verify: `python scripts/check_docs.py` passes.

## 3. Remove the older script

- [ ] 3.1 Delete `toolkit/skills/jois-story-plan/bundle-artboard.mjs`, `toolkit/tests/story/bundle-artboard.test.mjs`, and each fixture under `toolkit/tests/story/fixtures/boards/` and `canvas-files/` that no other test reads. Verify: a search for `bundle-artboard` over `toolkit/`, `viewer/`, `wiki/`, `scripts/` and `CLAUDE.md` finds nothing, and `python toolkit/check_toolkit.py` passes.

## 4. Whole change

- [ ] 4.1 Try the steps with mock data under `.scratch/`: pack two screens of the made-up export into an issue folder, zip them, read the zip back into a new folder and run the browser check there. Create no issue. Verify: both screens are complete from the zip.
- [ ] 4.2 Run the project's test commands for the whole change, the independent suites at the same time, and fix what fails. Verify: `python toolkit/check_toolkit.py`, `python -m pytest toolkit`, `node --test toolkit/tests/story/*.test.mjs`, and from `viewer/` `npm run lint`, `npm run typecheck` and `npm test` all pass.
