# Spec Delta

## ADDED Requirements

### Requirement: The table lists the archived folder
The table SHALL list `slices/archived/<slice>/ARCHIVED.md` and `slices/archived/<slice>/source.json`, written by `/jois-code:archive`, as `committed`. The printed `.gitignore` block SHALL re-include both and ignore every other file of an archived slice's folder.

#### Scenario: Rows of the archived folder
- **WHEN** the table is read
- **THEN** it lists both paths as `committed` with `/jois-code:archive` as the writer

#### Scenario: Status of an archived slice
- **WHEN** a mock `.plans/` tree holds `ARCHIVED.md`, `source.json` and `notes.md` in `slices/archived/streaks/`, the printed block is the repo's `.gitignore`, and `git status --porcelain --untracked-files=all` runs
- **THEN** it lists `ARCHIVED.md` and `source.json` and not `notes.md`

#### Scenario: Open slices are unaffected
- **WHEN** the same tree holds an open slice with one file of every row
- **THEN** git shows and ignores the same files of that slice as with the earlier block
