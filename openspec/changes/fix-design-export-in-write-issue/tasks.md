# Tasks

## 1. Bundle script: report and scan

- [x] 1.1 Ask the user for one zip made with Share > Export on a canvas they choose, since the mock-data rule forbids opening a real canvas unasked. Unzip it into `.scratch/export-sample/` and write down its folder layout, its file names and how its boards name the stylesheet and `support.js`, as a note in this task's result (design D4). Verify: the result names the layout and whether the HTML files hold a `/_blob/` link; delete `.scratch/export-sample/` afterwards. When the user has no zip, record that and carry on: the unzip step then scans every `.html` file at any depth, as design D4 says.
  - Result: no export zip was available in this unattended apply run, so the unzip step scans every `.html` file at any depth (design D4). A real sample is still wanted to confirm the layout; the final report asks for one.
- [x] 1.2 Add three made-up boards under `toolkit/tests/story/fixtures/boards/`: one with two `/_blob/` links of different hashes, one with a `bundle.js` script tag and one with a `url(/_blob/<hash>)` inside a style block. Use only `mock-` names and mock content. Verify: the files exist, hold no real name or link, and `node --test toolkit/tests/protect/*.test.mjs` is unaffected.
- [x] 1.3 In `toolkit/skills/jois-story-plan/bundle-artboard.mjs`, collect the distinct `/_blob/` hashes of each board and every script tag other than `support.js` and the `text/x-dc` script, and print them per board (design D1). Verify: new tests in `toolkit/tests/story/bundle-artboard.test.mjs` show both hashes of the two-stylesheet board and the `bundle.js` tag named, and the one-stylesheet board prints nothing new.
- [x] 1.4 Add the leftover scan and exit code 3 after bundling, writing the files first, and a `--scan-only <folder>` option that scans in place and writes nothing (design D2, D3). A hit is any `src`, `href` or `url(` value that is not a relative file of the folder, a same-page `#` anchor or a sibling `<stem>.html`, plus any `claude.ai` address and any `_blob/`. Verify: tests cover a clean board (exit 0), each of the three new boards (exit 3 with a named line), a sibling link and an anchor that are not hits, `--scan-only` writing no file, and exit codes 1 and 2 unchanged.

## 2. Command and plan skill

- [ ] 2.1 In `toolkit/commands/jois-git/write-issue.md` step 5, read the script's exit code: on 3, name each board and reference from its lines, present no draft, and ask the user to export the canvas with Share > Export and give the zip's path, then end the turn. Add the reply path: unzip into `.scratch/<name>-design/`, run `--scan-only` on it, scan the HTML files for secrets, then zip and present as after bundling. Add `Bash(powershell -NoProfile -Command Expand-Archive*)` and `Bash(unzip *)` to `allowed-tools`, bump `metadata.version` to `1.5.0` and set `last_updated`. Verify: `python toolkit/check_toolkit.py` passes and `python -m pytest toolkit/tests/test_write_issue_command.py` passes after its assertions are updated to the new steps.
- [ ] 2.2 In `toolkit/skills/jois-story-plan/SKILL.md`, in step 3 of "Save the design copies", add that exit code 3 does not stop the run: report each flagged board and reference and mark that copy as flagged in the reply. Verify: `node --test toolkit/tests/story/plan-skill.test.mjs` passes with a new assertion for the sentence.
- [ ] 2.3 Run `viewer/scripts/sync-skill-logic.ts` only if the bundle script is among the files it copies, and only through the project's `npm` script. Verify: `git status` shows no stray copy, or the copy matches its source.

## 3. Docs

- [ ] 3.1 Docs task: modified wiki/toolkit/Command-Details.md. Say in the design export paragraph that the script reports every stylesheet link and extra script, that a leftover claude.ai reference stops the export with a named board and reference, and that the user then exports the canvas with Share > Export and gives the zip's path. State what is verified (the stop, the scan) and what is assumed (the zip layout, until task 1.1 settles it). Verify: `python scripts/check_docs.py` passes.

## 4. Whole-change check

- [ ] 4.1 Run the project's own test commands for the whole change and finish any fix the failures need: `node --test toolkit/tests/story/*.test.mjs` (with absolute paths), `node --test toolkit/tests/protect/*.test.mjs`, then `cd toolkit; python check_toolkit.py; python -m pytest` and `python scripts/check_docs.py`. Verify: every command exits 0, reported by the test-runner agent.
