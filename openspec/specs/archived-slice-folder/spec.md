# archived-slice-folder Specification

## Purpose

Says where an archived slice lives in a backlog, how it gets there and back, when it stays where it is, and how scripts and commands find a slice in either place, so that a listing of `slices/` shows only open work.

## Requirements

### Requirement: Archived slices live in their own folder
An archived slice that is reduced to its record SHALL be kept in `<backlog>/slices/archived/<slice>/`, under its unchanged slice name. Every other slice SHALL be kept in `<backlog>/slices/<slice>/`.

#### Scenario: Listing after an archive
- **WHEN** the backlog `habits` has the planned slice `reminders` and the slice `streaks` is archived
- **THEN** `slices/` holds `reminders` and `archived`, and `slices/archived/` holds `streaks`

#### Scenario: Name in a Depends on line
- **WHEN** `streaks` was moved and the document of `reminders` says `Depends on: habits/streaks`
- **THEN** the line still names a known, built slice and needs no edit

### Requirement: The record decides what is archived
A slice SHALL count as archived because of its `ARCHIVED.md`, never because of its folder. An archived slice still in `slices/<slice>/` SHALL be treated by every script and command as one in `slices/archived/<slice>/`.

#### Scenario: Slice archived before this change
- **WHEN** `slices/streaks/` holds only `ARCHIVED.md` and `source.json` and the slice queue is read
- **THEN** `streaks` is reported as built, as it is from `slices/archived/streaks/`

### Requirement: A slice is found in both places
Every skill script and every `jois-code` and `jois-git` command that looks for a slice SHALL look in `slices/<slice>/` and in `slices/archived/<slice>/`, in the working folder and on any branch it reads. The folder `archived` SHALL NOT be listed as a slice.

#### Scenario: Run on a moved slice
- **WHEN** the user runs `/jois-code:run habits/streaks` and the slice is in `slices/archived/streaks/`
- **THEN** the run finds it and treats it as a reduced slice

#### Scenario: Branches that differ
- **WHEN** the default branch holds a slice in `slices/<slice>/` and a build branch holds its record in `slices/archived/<slice>/`
- **THEN** the slice queue reports one slice, ready on that branch

#### Scenario: List of slices
- **WHEN** the slices of a backlog with moved slices are listed
- **THEN** each slice appears once by its own name and no slice named `archived` appears

### Requirement: Two copies of a slice are never chosen between
When a slice has a folder in both places, a script SHALL change nothing, name both paths and stop, and a command SHALL ask the user which one to use.

#### Scenario: Both folders exist
- **WHEN** `slices/streaks/` and `slices/archived/streaks/` both exist and the move script runs for `streaks`
- **THEN** it moves nothing and names both paths

#### Scenario: Leftover folder after a pull
- **WHEN** git moved a slice to `slices/archived/streaks/` and `slices/streaks/` still holds only local files, with no `source.json`, `tasks.md` or `ARCHIVED.md`
- **THEN** the leftover folder is not a copy, and the slice is found in `slices/archived/streaks/`

#### Scenario: Two copies on an unrelated branch
- **WHEN** a slice that the user did not ask for has both folders on some branch and the slice queue is read
- **THEN** the queue warns, names both paths and still orders the slices asked for

### Requirement: The name archived is reserved
The slice writer SHALL refuse a slice named `archived` and say that the name is reserved.

#### Scenario: Slice named archived
- **WHEN** the slice writer is given the slice name `archived`
- **THEN** it writes nothing and says the name is reserved

### Requirement: Only a reduced slice is moved
The move script SHALL move a slice only when its folder holds `ARCHIVED.md` and no working file or `designs/` folder. It SHALL move the whole folder, with any other file the user keeps there.

#### Scenario: Open slice
- **WHEN** the move script is run for a slice with no `ARCHIVED.md`
- **THEN** it moves nothing and says the slice is not archived

#### Scenario: Delete did not finish
- **WHEN** the folder holds `ARCHIVED.md` and `tasks.md`
- **THEN** it moves nothing and names `tasks.md`

#### Scenario: A file of the user's own
- **WHEN** the folder also holds `notes.md`
- **THEN** `notes.md` is in `slices/archived/<slice>/` after the move

### Requirement: A move never hides a file from git
Before a move, the script SHALL check each file of the slice that git does not ignore. When git would ignore one of them at the new place, it SHALL leave the slice where it is, name the file, and say how to print the `.gitignore` block to add.

#### Scenario: Older .gitignore block
- **WHEN** the project's `.gitignore` has the block without the archived folder and the slice's `ARCHIVED.md` is tracked
- **THEN** the slice stays in `slices/<slice>/` and the message names `ARCHIVED.md` and `print-gitignore.mjs`

#### Scenario: Records are local anyway
- **WHEN** the project ignores its whole data folder
- **THEN** the slice is moved, because nothing git shows today would be hidden

### Requirement: Links in the record follow the move
A move in either direction SHALL rewrite the relative links of `ARCHIVED.md` so that each still opens the same file. It SHALL change nothing else in the file.

#### Scenario: Link to a wiki page
- **WHEN** `ARCHIVED.md` links to a `Known limits` section of a wiki page and the slice is moved
- **THEN** the link opens the same page and section from the new folder

#### Scenario: There and back
- **WHEN** a slice is moved to the archived folder, moved back and moved again
- **THEN** `ARCHIVED.md` is byte for byte the same after the first and the last move

### Requirement: Slices archived earlier are moved on request
The move script SHALL, when given a backlog and no slice, move every reduced slice of that backlog and print one line per slice, moved or left with its reason. A check mode SHALL print the same and change nothing. The script SHALL NOT stage or commit.

#### Scenario: Backlog with old records
- **WHEN** the user runs the script for a backlog with four reduced slices and five open ones
- **THEN** the four are moved, the five stay, and git shows the move as uncommitted

#### Scenario: Second run
- **WHEN** the script is run again
- **THEN** it says there is nothing to move and succeeds

### Requirement: Restoring brings a slice back to open work
A restore of a slice in `slices/archived/<slice>/` SHALL move it to `slices/<slice>/` and then restore its working files there. When there is no backup, it SHALL move nothing.

#### Scenario: Restore with a backup
- **WHEN** a restore runs for a moved slice whose backup exists
- **THEN** `slices/<slice>/` holds the record and the working files, and `slices/archived/<slice>/` is gone

#### Scenario: Restore with no backup
- **WHEN** no backup exists on this machine
- **THEN** the slice stays in `slices/archived/<slice>/` and the script says there is no backup

### Requirement: Planning an archived slice again reopens it
When the slice writer writes a slice that is in `slices/archived/<slice>/`, it SHALL move it to `slices/<slice>/` and write there. With `--check` it SHALL move nothing.

#### Scenario: Redraw
- **WHEN** a confirmed redraw of the archived slice `streaks` is written
- **THEN** `slices/streaks/` holds the new document, tasks and the earlier `ARCHIVED.md`

### Requirement: An uncommitted move does not block a build
`/jois-code:apply` SHALL treat changes in both folders of its own slice as the slice's own, so a restored slice's uncommitted move is not reported as unrelated work, and SHALL NOT stage it.

#### Scenario: Fix after a review
- **WHEN** triage restored a slice and apply's fix mode runs
- **THEN** apply commits the fix by its own paths and does not stop because of the moved record
