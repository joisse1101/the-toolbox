# Tasks

Tests use mock repos and mock slices in temp folders, never a real data folder.

## 1. File table and .gitignore block

- [x] 1.1 Add the rows `slices/archived/<slice>/ARCHIVED.md` and `slices/archived/<slice>/source.json` to `viewer/shared/skill-support/plans-files.ts` and to `viewer/shared/guidelines/plans-files.md`, and print the four deeper lines of design.md after the `slices/*/*` lines. Update `viewer/test/shared/plans-files.test.ts`. Verify: `node --test viewer/test/shared/plans-files.test.ts`
- [x] 1.2 Run `node viewer/scripts/sync-skill-logic.ts` to refresh the copies in the story skills. Extend `toolkit/tests/story/print-gitignore.test.mjs` with an archived slice that holds a `notes.md`, and an open slice whose status is unchanged. Verify: `node --test toolkit/tests/story/print-gitignore.test.mjs toolkit/tests/story/plans-files-writers.test.mjs`
- [x] 1.3 Docs task: modified `wiki/contributing/viewer/architecture/Data-Folder.md`: the new folder in the layout, its two committed files and the block lines. Verify: `python scripts/check_docs.py`

## 2. Finding a slice in both places

- [x] 2.1 Add `toolkit/skills/jois-story-plan/slice-folders.mjs` with the reserved name, the lookup (existing folder, open path for a new slice, error when both exist) and the list without `archived`. Make `read-diagrams.mjs` take `slicePath` and `listSlices` from it, and handle the two-copies error in `read-diagrams.mjs`, `read-slice-terms.mjs`, `remove-working-files.mjs` and `write-diagram.mjs`. Verify: a new `toolkit/tests/story/slice-folders.test.mjs` covers open, archived, both, neither and the list
- [x] 2.2 Make the slice writer refuse the name `archived`, and let its `Depends on:` check know slices in both places. Verify: `node --test toolkit/tests/story/depends-on.test.mjs toolkit/tests/story/write-diagram-draft.test.mjs` with new cases
- [x] 2.3 Make `read-slice-queue.mjs` accept both paths on every branch it reads and in the working folder. Verify: new cases in `toolkit/tests/story/read-slice-queue-states.test.mjs` for a moved slice on the default branch, a record moved only on the build branch, and a need on a moved slice

## 3. Moving a slice

- [x] 3.1 Add the move to `slice-folders.mjs`: rename in one step, recompute the relative links of `ARCHIVED.md` outside code with line endings kept, and rename back when the link write fails. Verify: unit tests for a wiki link with an anchor, a link to a neighbouring slice, a link in code, CRLF text, and there-and-back giving the same bytes
- [x] 3.2 Add `move-archived-slices.mjs <backlog> [<slice>] [--check]` with the checks of the spec: only a reduced slice, a free target, a `slices/archived/` that is not itself a slice, and no file that git would newly hide. Verify: a new `toolkit/tests/story/move-archived-slices.test.mjs` runs it in mock git repos for each scenario of the requirements "Only a reduced slice is moved", "A move never hides a file from git" and "Slices archived earlier are moved on request"
- [x] 3.3 Make `remove-working-files.mjs --restore` check the backup, move the slice back, then restore. Verify: new cases in `toolkit/tests/story/remove-working-files.test.mjs` with and without a backup
- [x] 3.4 Make `write-diagram.mjs` move an archived slice back before it writes, and move nothing with `--check`. Verify: new cases in `toolkit/tests/story/write-diagram-draft.test.mjs`
- [x] 3.5 Docs task: modified `wiki/contributing/viewer/architecture/Story-Skills-Internals.md`: the new module and script, who runs it, and the move back on restore and redraw. Verify: `python scripts/check_docs.py`

## 4. Archive and triage commands

- [x] 4.1 Change `toolkit/commands/jois-code/archive.md`: find a slice in both places, run the move script after the delete, stage both sides of the move by explicit path, commit in place when the move is refused or the script is missing, and name the new path at the end. Add the script to `allowed-tools`. Verify: updated assertions in `toolkit/tests/test_archive_command.py`
- [x] 4.2 Change the unchanged-rerun part of `archive.md` as design.md says: the wiki pages are checked before the delete, and both slice folders after the move. Verify: assertions on the order in `toolkit/tests/test_archive_command.py`
- [x] 4.3 Change `toolkit/commands/jois-code/triage.md`: find a slice in both places, say that a restore moves it, and run the move script after the restored files are removed. Add the script to `allowed-tools`. Verify: updated assertions in `toolkit/tests/test_triage_command.py`
- [x] 4.4 Docs task: modified `wiki/user-guide/Story-To-Code.md`, `wiki/user-guide/toolkit/Toolkit-Guide.md`, `wiki/user-guide/viewer/Story-Skills.md` and `wiki/user-guide/viewer/User-Flows.md`: where an archived slice goes, what a restore does, and the three steps for slices archived earlier (reinstall, replace the `.gitignore` block, run the move script). Verify: `python scripts/check_docs.py`

## 5. The other commands and guidelines

- [x] 5.1 Change the slice searches of apply, review, run, run-slices and validate in `toolkit/commands/jois-code/`, and of `toolkit/commands/jois-git/write-pr.md` and `update-pr.md`, to cover both places. In `run-slices.md` this includes the `git ls-tree` path of a build branch. Verify: a new `toolkit/tests/test_slice_locations.py` fails on any slice search pattern in a command or guideline that misses `slices/archived/`
- [x] 5.2 Change the "still current" rule in apply, run, archive, write-pr and update-pr so that both folders of the slice, and the move between them, count as its own files. Verify: `toolkit/tests/test_current_commit_rule.py` also requires both folders in each sentence
- [x] 5.3 Make `apply.md` treat changes in both folders of its slice as the slice's own, and never stage the move. Verify: an assertion in `toolkit/tests/test_apply_command.py`
- [x] 5.4 Update `viewer/shared/guidelines/reading-sources.md` and `diagram-conventions.md` for the two places and the reserved name, then run `node viewer/scripts/sync-skill-logic.ts`. Verify: `git status` shows only the sources and their copies changed
- [x] 5.5 Docs task: modified `wiki/contributing/toolkit/Command-Details.md`: finding a slice, the current rule, the move step of archive, the restore and triage. Verify: `python scripts/check_docs.py`

## 6. Integration

- [x] 6.1 In a mock repo under `.scratch/` with a bare mock remote, take one mock slice through the scripts: reduce, move, commit, restore, reduce, move. Verify: `git status --porcelain` is empty at the end and `read-slice-queue.mjs` reports the slice as merged or ready
- [x] 6.2 Run the project's test commands for the whole change and complete any fixes the failures need. Verify: `npm run lint`, `npm run typecheck` and `npm test` in `viewer/`; `python check_toolkit.py` and `python -m pytest` in `toolkit/`; `node --test toolkit/tests/story/*.test.mjs` and `node --test toolkit/tests/protect/*.test.mjs` from the root; `python scripts/check_docs.py`

## 7. Fix round 1 (from opsx:verify)

- [x] 7.1 Fix: the plan skill's commit leaves the old `slices/archived/<slice>/` in git after an archived slice is planned again, so the branch holds two copies, in `toolkit/skills/jois-story-plan/SKILL.md`. Verify: an assertion in `toolkit/tests/story/plan-skill.test.mjs`, and `python scripts/check_docs.py` after `wiki/contributing/viewer/architecture/Story-Skills-Internals.md` says it
- [ ] 7.2 Run the project's test commands and fix any failure

## Workflow follow-up

- Test the edited archive and triage commands live in the sample's mock repo, as CLAUDE.md describes. Reinstalling a global copy needs the user's yes.
- After the merge, the user reinstalls the toolkit and moves the older slices in each project.
