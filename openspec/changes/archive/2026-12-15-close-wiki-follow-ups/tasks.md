# Tasks

## 1. Unchanged archive rerun

- [x] 1.1 In `toolkit/commands/jois-code/archive.md` step 7, after the `Commit` bullet of `## Sources`, say that a rerun drafts the row with the `Date` and `Commit` cells it already has and that step 8 sets them, only when the run wrote something.
- [x] 1.2 In step 8, reword the "no page was written" bullet so it applies to a refused page or a first run that wrote no page (a rerun leaves the existing `ARCHIVED.md` as it is), change "every mapped page was written" to "written or already right", and add the **Unchanged rerun** bullet: after 8a, count what the run wrote; when it wrote something, set the row's `Date` and `Commit` and go on; when it wrote nothing, nothing was refused or skipped, `ARCHIVED.md` names the current tested and reviewed commits and `git status --porcelain` on the archive's own paths prints nothing, leave the row and `ARCHIVED.md`, skip 8b and 8c, commit nothing and end with `Unchanged: nothing to archive. Pages added 0, replaced 0, unchanged <n>, skipped 0.`; otherwise go on with the row as it is.
- [x] 1.3 Confirm that `allowed-tools` already covers the `git status --porcelain` call (`Bash(git status:*)`), and update the Resuming section's first bullet to state the unchanged rerun and what the row's `Commit` now records.
- [x] 1.4 Bump `archive.md` to `version: "2.9.0"` and `last_updated: "2026-12-15"`, update the pins in `toolkit/tests/test_archive_command.py`, and add tests that pin the step 7 sentence, the Unchanged rerun bullet with its four conditions and its report line, the reworded step 8 bullets and the Resuming text.
- [x] 1.5 Docs task: modified `wiki/toolkit/Command-Details.md`, describing the unchanged rerun where the page describes the source row and the rerun. Verify: `python scripts/check_docs.py` passes.

## 2. Routing migration docs

- [x] 2.1 Docs task: modified `wiki/toolkit/Docs-Setup.md`, adding to "Migrating an old block" that any other hand-written line between the markers, such as a project's own bullet, moves word for word to directly above the begin marker after the hand lines from above the heading and is named in the question, with the reason that a re-run replaces every line between the markers. Verify: `python scripts/check_docs.py` passes.

## 3. Verify

- [x] 3.1 Verify live: copy the e2e GitLab story mock to `.scratch/e2e-followups/`, install the changed command at project scope with `toolkit\install\Install-Toolkit.ps1 -Scope project -Path <mock> -Command jois-code -Force`, run a headless rerun of `/jois-code:archive habits/streaks run` from the project copy, and confirm HEAD is unchanged, `ARCHIVED.md` is byte-identical and the report says `Unchanged: nothing to archive`.
- [x] 3.2 Run the project's test commands for the whole change and fix any failure. Verify: `cd toolkit; .venv/Scripts/python check_toolkit.py; .venv/Scripts/python -m pytest`, `node --test toolkit/tests/story/*.test.mjs`, `node --test toolkit/tests/protect/*.test.mjs`, from `viewer/` `npm run lint`, `npm run typecheck` and `npm test`, `python -m pytest scripts/tests`, `npx openspec validate --specs` and `python scripts/check_docs.py`.
