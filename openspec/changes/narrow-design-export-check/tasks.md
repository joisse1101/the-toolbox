# Tasks

## 1. Bundle script

- [x] 1.1 In `toolkit/skills/jois-story-plan/bundle-artboard.mjs`, sort references into leftovers and notes as D1 and D2 of design.md say: keep for each reference whether it is followed or loaded, return `notes` beside `leftovers` and `hits`, print `note: <file>: <reference>` lines, and set exit code 3 only for a leftover. Update the header comment and the usage text. In `toolkit/tests/story/bundle-artboard.test.mjs`, change the tests that expect a stop for `mailto:`, `javascript:` and public addresses, and add one test per scenario of "The bundle script tells a leftover from a note". Verify: `node --test toolkit/tests/story/bundle-artboard.test.mjs` passes.

## 2. Callers

- [x] 2.1 In `toolkit/commands/jois-git/write-issue.md`, say in the export step that a `note:` line does not stop the export, reword the exit code 3 text to "the page misses something it needs or points at claude.ai", and have step 7 list the notes and say they stay in the zip. Set `version` to 1.5.3 with today's `last_updated`. Update `toolkit/tests/test_write_issue_command.py`: the version test, and one assert each for the note rule and the listing. Verify: `python -m pytest toolkit/tests/test_write_issue_command.py` passes with the project's `.venv`.
- [x] 2.2 In `toolkit/skills/jois-story-plan/SKILL.md`, "Save the design copies", say that a copy with only `note:` lines is clean, is committed, and has its notes named in the reply. Set `version` to 2.2.1 with today's `last_updated`. Add an assert to `toolkit/tests/story/plan-skill.test.mjs`. Verify: `node --test toolkit/tests/story/plan-skill.test.mjs` passes.
- [x] 2.3 Docs task: modified wiki/contributing/toolkit/Command-Details.md, modified wiki/user-guide/viewer/Story-Skills.md. Explain leftovers and notes in the paragraphs on the scan and on the design copies. Verify: `python scripts/check_docs.py` passes.

## 3. Final check

- [x] 3.1 Run the project's test commands for the whole change and complete any fixes the failures need. Verify: `cd toolkit; python check_toolkit.py; python -m pytest`, `node --test <abs>/toolkit/tests/story/*.test.mjs` and `python scripts/check_docs.py` all exit 0.

## Workflow follow-up

- The user reinstalls `jois-story-plan` and the `jois-git` commands before the fix reaches other projects.
