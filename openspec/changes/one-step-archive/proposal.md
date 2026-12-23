# Proposal

## Why

Archiving a slice takes two steps. `/jois-code:archive` writes the wiki before the PR, and the user has to start a second session after the merge to run `archive cleanup`, which makes one more commit. Archive should be one step that leaves the wiki written and the slice cleaned up before the PR opens.

The second step was added so that a fix after the PR review can still use the slice's working files (`tasks.md`, `UC-<slice>.md` and the result files). A local backup keeps that ability without the second step.

## What Changes

- Archive deletes the working files and `designs/` in the same run that writes the wiki, and commits the tracked deletions with the archive commit. It asks no "Delete them" or "Keep them" question.
- Before it deletes, archive copies those files to a backup inside git's own folder, which git never tracks or pushes.
- `ARCHIVED.md` also records the scope (in and out), the decisions made without review and how the slice was tested, so the PR commands lose nothing.
- `/jois-code:triage` restores the backup when a PR of a cleaned-up slice has comments to sort, and removes the files again when nothing is left to fix.
- `/jois-code:run` continues to the PR stage from a slice that archive has already cleaned up.
- **BREAKING**: `/jois-code:archive cleanup` is removed, `/jois-git:land` no longer starts it, and the run no longer reminds the user to run it.

Non-goals:

- Changing the OpenSpec change forms of run or archive.
- Cleaning up slices archived before this change. The user runs the delete script once for those.
- Backing up across machines or clones.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `code-archive`: archive reduces the slice itself, backs the files up first, records more in `ARCHIVED.md` and loses its cleanup mode.
- `pr-review-triage`: triage restores a reduced slice from its backup instead of stopping.
- `code-slice-run`: a reduced slice with a current record goes on to the PR stage.
- `toolkit-skills`: the PR body takes scope, decisions and tests from `ARCHIVED.md`.
- `pr-stack-landing`: land no longer starts a cleanup.
- `plans-file-lifecycle`: `removed by archive` means removed when archive runs, with a backup.

## Impact

- `toolkit/commands/jois-code/archive.md`, `run.md`, `triage.md`, and the wording about cleanup in `apply.md` and `validate.md`.
- `toolkit/commands/jois-git/write-pr.md`, `update-pr.md` and `land.md`.
- `toolkit/skills/jois-story-plan/remove-working-files.mjs`, which gains the backup and a `--restore` flag.
- `viewer/shared/skill-support/plans-files.ts` and `viewer/shared/guidelines/plans-files.md`, with their generated copies under `toolkit/skills/`.
- Tests under `toolkit/tests/` for these commands and the script.
- The installed copies change only when the user reinstalls with `Install-Toolkit.ps1`.

Wiki pages:

- modified `wiki/user-guide/Story-To-Code.md`
- modified `wiki/user-guide/viewer/User-Flows.md`
- modified `wiki/user-guide/viewer/Story-Skills.md`
- modified `wiki/user-guide/toolkit/Toolkit-Guide.md`
- modified `wiki/contributing/toolkit/Command-Details.md`
- modified `wiki/contributing/toolkit/Task-Agent.md`
- modified `wiki/contributing/viewer/architecture/Data-Folder.md`
- modified `wiki/contributing/viewer/architecture/Story-Skills-Internals.md`
