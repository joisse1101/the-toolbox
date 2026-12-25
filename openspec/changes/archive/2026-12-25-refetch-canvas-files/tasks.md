# Tasks

## 1. Bundle script and plan

- [x] 1.1 In `toolkit/skills/jois-story-plan/bundle-artboard.mjs`, add `--files <folder>` as D3 of design.md says: resolve every canvas file from that folder and never from the board's own. Refuse it with `--scan-only` (exit 2). Update the header comment and the usage text. Add a test in `toolkit/tests/story/bundle-artboard.test.mjs` for each of the scenarios "Named folder wins over a file beside the board" and "Named folder lacks the file", one for a path that leaves the named folder, and one for the refused combination. Verify: `node --test toolkit/tests/story/bundle-artboard.test.mjs` passes.
- [x] 1.2 In `toolkit/skills/jois-story-plan/SKILL.md`, "Save the design copies", make a new folder `.scratch/artifacts/files-<slice>-<canvas>` for each canvas with `mkdir`, adding a number while it exists, pass it as `--files` in both runs, and save each fetched file as `<that folder>/<path>`. Remove the sentence that fetches repeated paths again for the next canvas, and keep the one that reports a path that repeats with other content. Say that the boards are not downloaded again. Add `Bash(mkdir .scratch/artifacts/*)` to the allowed tools, update the example command, and set `version` to 2.4.0 with today's `last_updated`. Update `toolkit/tests/story/plan-skill.test.mjs`. Verify: `node --test toolkit/tests/story/plan-skill.test.mjs` passes.
- [x] 1.3 Docs task: modified wiki/user-guide/viewer/Story-Skills.md. Say that plan fetches the canvas files again each time it saves copies, while the boards stay the ones the slice was planned from. Verify: `python scripts/check_docs.py` passes.

## 2. Write-issue

- [x] 2.1 In `toolkit/commands/jois-git/write-issue.md`, step 5, make the export folder new for each run as D1 and D2 say: `mkdir -p .scratch/`, then `mkdir .scratch/<name>-design`, with a number added to `<name>` while it exists. Say that a change request in the same run goes on in the same folder. In item 8, unzip a given zip into a new `.scratch/<name>-export/` (D4), and scan and zip only that folder; item 9 uses the same folder after a given zip. Make sure item 6 names the right folder for both paths. Add `Bash(mkdir .scratch/*)` to the allowed tools and set `version` to 1.8.0 with today's `last_updated`. Update `toolkit/tests/test_write_issue_command.py`, the version test included. Verify: `python -m pytest toolkit/tests/test_write_issue_command.py` passes with the project's `.venv`.
- [x] 2.2 Add a test in `toolkit/tests/story/bundle-artboard.test.mjs` that `--scan-only` exits 0 on a folder with one clean page and 3 when a raw board lies in a subfolder, so the reason for the separate folder is recorded. Verify: `node --test toolkit/tests/story/bundle-artboard.test.mjs` passes.
- [x] 2.3 Docs task: modified wiki/contributing/toolkit/Command-Details.md. Describe the new folder per run, the number in the name, and the separate folder of a given zip, and correct the sentence that says a given zip is unzipped into `.scratch/<name>-design/`. Verify: `python scripts/check_docs.py` passes.

## 3. Final check

- [x] 3.1 Run the project's test commands for the whole change and complete any fixes the failures need. Verify: `cd toolkit; python check_toolkit.py; python -m pytest`, `node --test <abs>/toolkit/tests/story/*.test.mjs` and `python scripts/check_docs.py` all exit 0.

## Workflow follow-up

- The user reinstalls `jois-story-plan` and the `jois-git` commands before the change reaches other projects.
