# Tasks

## 1. Backup and restore in the delete script

- [x] 1.1 Make `toolkit/skills/jois-story-plan/remove-working-files.mjs` copy the files to `<git common dir>/jois-slice-backups/<backlog>/<slice>/` before it deletes, delete nothing when the copy fails or there is no repository, and add `--restore` that writes only missing files. Verify with new cases in `toolkit/tests/story/remove-working-files.test.mjs` (untracked files with `designs/`, failed backup, no repository, second delete with fewer files, restore beside a newer file): `node --test <abs>/toolkit/tests/story/remove-working-files.test.mjs` passes.
- [x] 1.2 Change the meaning of `removed by archive` in `viewer/shared/skill-support/plans-files.ts` and `viewer/shared/guidelines/plans-files.md`, then regenerate the copies with `viewer/scripts/sync-skill-logic.ts`. Verify that no copy under `toolkit/skills/` says "cleanup mode".
- [x] 1.3 Docs task: modified `wiki/contributing/viewer/architecture/Data-Folder.md`. Verify with `python scripts/check_docs.py`.

## 2. Archive in one step

- [x] 2.1 In `toolkit/commands/jois-code/archive.md`, add `## Scope`, `## Decisions made without review` and the validation commands to `ARCHIVED.md`; delete with the script after the record is read back, in the unchanged rerun too; stage the tracked deletions; name the restore command on a reduced slice and on a rejected commit; remove the cleanup mode from the description, Modes, Rules and body, and bump the version. Update `toolkit/tests/test_archive_command.py` and verify it passes.
- [x] 2.2 Change the cleanup wording in `apply.md` and `validate.md` to say archive removes the files. Verify that `toolkit/tests/test_validate_command.py` passes.
- [x] 2.3 Docs task: modified `wiki/user-guide/viewer/User-Flows.md`, `wiki/user-guide/viewer/Story-Skills.md` and `wiki/contributing/toolkit/Task-Agent.md`. Verify with `python scripts/check_docs.py`.

## 3. PR commands, run, triage and land

- [x] 3.1 In `write-pr.md` and `update-pr.md`, read scope, decisions and test commands from `ARCHIVED.md` when the working files are gone; keep the shared sections equal. Verify that `toolkit/tests/test_pr_commands.py` passes with new cases for both.
- [x] 3.2 In `run.md`, send a reduced slice with a current tested commit to update-pr (write-pr when there is no open PR), stop otherwise with the restore command, and drop the cleanup reminder. Verify that `toolkit/tests/test_run_command.py` passes.
- [x] 3.3 In `triage.md`, restore a reduced slice before reading `review-comments.md`, stop when there is no backup, and remove the files again when no entry is `open` or `proposed` and no reply waits. Add the script to `allowed-tools`. Verify that `toolkit/tests/test_triage_command.py` passes.
- [x] 3.4 Remove the slice cleanup step and its mentions from `toolkit/commands/jois-git/land.md`. Verify that `toolkit/tests/test_land_command.py` passes.
- [x] 3.5 Docs task: modified `wiki/user-guide/Story-To-Code.md`, `wiki/user-guide/toolkit/Toolkit-Guide.md` and `wiki/contributing/toolkit/Command-Details.md`, including the restore command and the one-time delete for slices archived earlier. Verify with `python scripts/check_docs.py`.

## 4. Whole-change check

- [x] 4.1 Run the project's tests and fix any failure. Verify: `cd toolkit; python check_toolkit.py; python -m pytest`, `node --test <abs>/toolkit/tests/story/*.test.mjs`, `node --test toolkit/tests/protect/*.test.mjs`, and in `viewer/` `npm run lint`, `npm run typecheck` and `npm test` all exit 0.

## Workflow follow-up

- Ask the user before reinstalling the changed commands with `Install-Toolkit.ps1`, because that writes to `~/.claude`.
- Ask before recording the story-to-code sample again. It costs model tokens and is needed only if `sample-stages.test.mjs` fails.
