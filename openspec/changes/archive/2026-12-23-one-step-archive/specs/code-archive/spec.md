# Spec Delta

## ADDED Requirements

### Requirement: Archive stages only its own paths
Archive SHALL stage by explicit path the wiki pages, the root `CLAUDE.md` when it added a routing row, the slice's `ARCHIVED.md` and `source.json`, and the deletion of each tracked working file. It SHALL NOT stage an ignored file.

#### Scenario: Another file in the slice folder
- **WHEN** the slice folder also holds `notes.md`
- **THEN** archive's commit does not include it

### Requirement: Archive reduces the slice in the same run
After the docs check passes and `ARCHIVED.md` is written and read back, archive SHALL delete the working files present and the `designs/` folder, in run mode and by hand, without asking. It SHALL keep `ARCHIVED.md`, `source.json` and any other file or folder, naming each one kept, and SHALL NOT edit a story. It SHALL have no cleanup mode.

#### Scenario: One step
- **WHEN** archive finishes on a built and validated slice
- **THEN** the slice folder holds only `ARCHIVED.md` and `source.json`

#### Scenario: A refused page deletes nothing
- **WHEN** a page is refused or the docs check fails
- **THEN** every working file stays in the slice folder

#### Scenario: An unknown file in the folder
- **WHEN** the slice folder holds `notes.md`
- **THEN** archive names it and keeps it

### Requirement: Working files are backed up before they are deleted
Before a working file is deleted it SHALL be copied to a backup inside the repository's git folder, which git never tracks or pushes and which every worktree shares. When the copy fails or there is no repository, nothing SHALL be deleted. A restore SHALL write only files missing from the slice folder.

#### Scenario: Untracked files
- **WHEN** git has no copy of the working files and archive deletes them
- **THEN** a restore brings back every one, the `designs/` copies included

#### Scenario: Backup fails
- **WHEN** the backup cannot be written
- **THEN** archive deletes nothing and says why

#### Scenario: Restore beside a newer file
- **WHEN** the slice folder holds a redrawn `tasks.md` and a restore runs
- **THEN** that `tasks.md` is left as it is

### Requirement: The slice record holds what the PR needs
`ARCHIVED.md` SHALL list the stories and acceptance criteria in scope, the open questions and uncovered rules out of scope, every bullet of `decisions.md` verbatim, and the commands and pages the validation used.

#### Scenario: Run made choices
- **WHEN** `decisions.md` holds two bullets
- **THEN** `ARCHIVED.md` holds both

## MODIFIED Requirements

### Requirement: Archive commits its pages by itself
After the docs check passes, archive SHALL commit what it wrote and deleted as one concern, `docs(wiki): archive <backlog>/<slice>`, without a confirmation word, creating a feature branch first on a protected branch. It SHALL NOT push, and SHALL end with a count of pages added, replaced, unchanged and skipped.

#### Scenario: Commits on a feature branch
- **WHEN** the pages are written and checked on branch `feat/streaks`
- **THEN** archive stages the wiki pages, `ARCHIVED.md`, `source.json` and the tracked deletions by explicit path, commits them once, prints the short hash and message, and pushes nothing

#### Scenario: Routing row in the same commit
- **WHEN** archive added a routing row to the root `CLAUDE.md`
- **THEN** `CLAUDE.md` is staged by explicit path in the same commit as the wiki pages

#### Scenario: Archive on main
- **WHEN** the pages are written and checked on `main`
- **THEN** archive creates a feature branch named after the slice, commits the same paths there without a confirmation word, prints the branch, the short hash and the message, and pushes nothing

#### Scenario: Slice record ignored by git
- **WHEN** the project's `.gitignore` ignores `ARCHIVED.md`
- **THEN** archive stages the wiki pages and tracked deletions only and says the slice record stays local

#### Scenario: Hook rejects the commit
- **WHEN** a pre-commit hook rejects archive's commit
- **THEN** archive stops and reports the rejection, does not retry or use `--no-verify`, and says how to restore the deleted files

#### Scenario: Unchanged rerun commits nothing
- **WHEN** a rerun finds nothing to change, as the rerun requirement defines it
- **THEN** archive stages nothing, makes no commit, names no confirmation word and pushes nothing

### Requirement: A rerun replaces in place
Rerunning archive for the same slice SHALL replace that slice's marked sections and its source row in place, and SHALL NOT add a second copy. On a rerun the source row SHALL keep its `Date` and `Commit` cells unless the run writes a page, a glossary entry, a navigation edit or a known-limits section; only then SHALL archive set them to today and to `git rev-parse HEAD`. Text outside the marked sections SHALL stay as it is, except that archive MAY append rows to the `## Current design` table as the append-only requirement says. A slice block is history that only archive writes. A slice whose folder holds `ARCHIVED.md` and no `tasks.md` has been reduced to its record and SHALL NOT be archived again: archive SHALL say it was archived on the date `ARCHIVED.md` names and SHALL write nothing.

#### Scenario: Second run
- **WHEN** a slice whose files were restored is archived again after a fix
- **THEN** its sections and row are replaced, the page holds one copy and the files are deleted again

#### Scenario: Current design untouched by the block replace
- **WHEN** a slice already archived is archived again
- **THEN** no existing line of the `## Current design` section changes

#### Scenario: Slice already reduced
- **WHEN** archive is run on a slice whose folder holds only `ARCHIVED.md` and `source.json`
- **THEN** archive says the slice was archived on the date in `ARCHIVED.md`, that its working files are gone, names the restore command, and writes nothing

#### Scenario: Rerun with nothing to change
- **WHEN** a slice with restored files is archived again, every page is already right, nothing is refused or skipped, `ARCHIVED.md` already names the tested commit of `validation.md` and the reviewed commit of `review.md`, and git reports no uncommitted change on the wiki pages, `ARCHIVED.md` and `source.json`
- **THEN** archive writes no page, leaves the source row and `ARCHIVED.md` as they are, deletes the restored files, commits nothing, and ends with `Unchanged: nothing to archive. Pages added 0, replaced 0, unchanged <n>, skipped 0.`

#### Scenario: Rerun that changes a page
- **WHEN** a rerun writes any page, such as one new row on `overview.md`
- **THEN** archive sets the slice's source row `Date` to today and `Commit` to `git rev-parse HEAD`, writes `ARCHIVED.md` and commits as on a first run

#### Scenario: Rerun after a new validation
- **WHEN** a rerun writes no page and `ARCHIVED.md` names an older tested commit than `validation.md`
- **THEN** archive rewrites `ARCHIVED.md`, leaves the source row as it is, and commits the record alone

#### Scenario: Review not run
- **WHEN** a rerun finds nothing to change and `review.md` is missing or says `Review: not run`, and `ARCHIVED.md` says `not run`
- **THEN** the review condition holds and the rerun is unchanged

## REMOVED Requirements

### Requirement: The slice is reduced to its record
**Reason**: The cleanup mode after the merge is replaced by the delete inside the archive run.
**Migration**: Run `remove-working-files.mjs <backlog> <slice>` once for a slice archived earlier that still has its files.

### Requirement: Archive keeps the working files until the PR merges
**Reason**: Archive now deletes them and keeps a backup.
**Migration**: Restore them with `remove-working-files.mjs <backlog> <slice> --restore`.
