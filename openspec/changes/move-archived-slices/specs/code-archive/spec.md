# Spec Delta

## ADDED Requirements

### Requirement: Archive moves the slice before it commits
After the working files are deleted and before it commits, archive SHALL move the slice to `slices/archived/<slice>/`, in run mode and by hand, without asking. It SHALL name the new path at the end.

#### Scenario: Archive on a feature branch
- **WHEN** archive finishes on the slice `habits/streaks`
- **THEN** the slice is in `slices/archived/streaks/` and the archive commit holds the move

### Requirement: A failed move does not undo the archive
When the slice cannot be moved, archive SHALL leave it in `slices/<slice>/`, still commit the wiki pages and the record there, and say why it was not moved and which command moves it later.

#### Scenario: Folder in use
- **WHEN** another program holds the folder open and the move fails
- **THEN** the slice is archived and committed in `slices/<slice>/`, and the reply names the reason and the move command

#### Scenario: Older plan skill
- **WHEN** the installed plan skill has no move script
- **THEN** archive commits the record in `slices/<slice>/` and says the plan skill is out of date

## MODIFIED Requirements

### Requirement: Archive stages only its own paths
Archive SHALL stage by explicit path the wiki pages, the root `CLAUDE.md` when it added a routing row, the slice's `ARCHIVED.md` and `source.json`, the deletion of each tracked working file, and both sides of the move of each tracked file of the slice folder. It SHALL NOT stage an ignored file.

#### Scenario: Another file in the slice folder
- **WHEN** the slice folder also holds an untracked `notes.md`
- **THEN** archive's commit does not include it

#### Scenario: Move in the archive commit
- **WHEN** archive moved the slice to `slices/archived/<slice>/`
- **THEN** its one commit holds `ARCHIVED.md` and `source.json` at the new place and no tracked file at the old one

#### Scenario: A tracked file of the user's own
- **WHEN** the slice folder holds a tracked `notes.md` with no uncommitted edit
- **THEN** the commit holds its move and no change to its text

### Requirement: Archive reduces the slice in the same run
After the docs check passes and `ARCHIVED.md` is written and read back, archive SHALL delete the working files present and the `designs/` folder, in run mode and by hand, without asking. It SHALL keep `ARCHIVED.md`, `source.json` and any other file or folder, naming each one kept, and SHALL NOT edit a story. It SHALL have no cleanup mode.

#### Scenario: One step
- **WHEN** archive finishes on a built and validated slice
- **THEN** the slice's folder, now `slices/archived/<slice>/`, holds only `ARCHIVED.md` and `source.json`

#### Scenario: A refused page deletes nothing
- **WHEN** a page is refused or the docs check fails
- **THEN** every working file stays in the slice folder

#### Scenario: An unknown file in the folder
- **WHEN** the slice folder holds `notes.md`
- **THEN** archive names it and keeps it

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
- **WHEN** a slice with restored files is archived again, every page is already right, nothing is refused or skipped, `ARCHIVED.md` already names the tested commit of `validation.md` and the reviewed commit of `review.md`, git reports no uncommitted change on the wiki pages, and none on the slice's two folders once the restored files are deleted and the slice is moved back
- **THEN** archive writes no page, leaves the source row and `ARCHIVED.md` as they are, deletes the restored files, moves the slice back to `slices/archived/<slice>/`, commits nothing, and ends with `Unchanged: nothing to archive. Pages added 0, replaced 0, unchanged <n>, skipped 0.`

#### Scenario: Rerun that changes a page
- **WHEN** a rerun writes any page, such as one new row on `overview.md`
- **THEN** archive sets the slice's source row `Date` to today and `Commit` to `git rev-parse HEAD`, writes `ARCHIVED.md` and commits as on a first run

#### Scenario: Rerun after a new validation
- **WHEN** a rerun writes no page and `ARCHIVED.md` names an older tested commit than `validation.md`
- **THEN** archive rewrites `ARCHIVED.md`, leaves the source row as it is, and commits the record alone

#### Scenario: Review not run
- **WHEN** a rerun finds nothing to change and `review.md` is missing or says `Review: not run`, and `ARCHIVED.md` says `not run`
- **THEN** the review condition holds and the rerun is unchanged
