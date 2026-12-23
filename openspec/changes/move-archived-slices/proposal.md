# Proposal

## Why

An archived slice keeps its folder under `<backlog>/slices/`, beside the slices still to build. The only sign that it is finished is the `ARCHIVED.md` inside, so a person must open each folder to tell finished work from open work, and this gets worse as slices pile up.

## What Changes

- `/jois-code:archive` moves the slice's folder to `<backlog>/slices/archived/<slice>/` once its working files are deleted, in the same commit. `slices/` then lists only open work.
- The slice's name does not change. `Depends on:` lines, wiki markers, branch names and command arguments keep working.
- `ARCHIVED.md` still decides whether a slice is archived. The folder only shows it, so an archived slice that was never moved stays valid.
- Every skill script and command that looks for a slice finds it in both places.
- Restoring a slice's working files, or planning the slice again, moves it back to `slices/<slice>/`. The next archive moves it again.
- A new script of the plan skill moves the slices of a backlog that were archived before this change. The user runs it, and it commits nothing.
- The printed `.gitignore` block covers the new folder. When a project's `.gitignore` would hide a file at the new place, the slice stays where it is and the user is told what to add.
- `archived` becomes a reserved name that no slice can have.

## Capabilities

### New Capabilities

- `archived-slice-folder`: where an archived slice lives, how it gets there and back, when it stays put, and how a slice is found in either place.

### Modified Capabilities

- `code-archive`: the archive run moves the reduced slice and stages the move; an unchanged rerun is judged after the move.
- `toolkit-skills`: moving the slice's own files does not make a validation or review out of date.
- `plans-file-lifecycle`: the file table and the `.gitignore` block cover `slices/archived/<slice>/`.
- `pr-review-triage`: triage moves a restored slice back to `slices/archived/` when it removes the restored files.
- `plan-stories-skill`: planning an archived slice again commits its move back with the plan files.
- `diagram-writer`: the move is named among the changes a plan script may make.

## Impact

- **Plan skill scripts:** `read-diagrams.mjs`, `write-diagram.mjs`, `read-slice-terms.mjs`, `read-slice-queue.mjs`, `remove-working-files.mjs`, and a new `move-archived-slices.mjs`.
- **Shared source:** `viewer/shared/skill-support/plans-files.ts` and the guidelines `plans-files.md`, `reading-sources.md` and `diagram-conventions.md`, with their generated copies in the story skills.
- **Commands:** `jois-code` apply, archive, review, run, run-slices, triage and validate, and `jois-git` write-pr and update-pr.
- **Viewer:** no change. It does not read slices.
- **Projects that use the toolkit:** the user reinstalls the toolkit, replaces the planner block in `.gitignore`, then runs the move script once per backlog.

Wiki pages:

- modified `wiki/user-guide/Story-To-Code.md`
- modified `wiki/user-guide/toolkit/Toolkit-Guide.md`
- modified `wiki/user-guide/viewer/Story-Skills.md`
- modified `wiki/user-guide/viewer/User-Flows.md`
- modified `wiki/contributing/toolkit/Command-Details.md`
- modified `wiki/contributing/viewer/architecture/Data-Folder.md`
- modified `wiki/contributing/viewer/architecture/Story-Skills-Internals.md`
