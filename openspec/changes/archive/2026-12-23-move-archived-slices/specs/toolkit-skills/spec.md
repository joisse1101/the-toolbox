# Spec Delta

## MODIFIED Requirements

### Requirement: A result file stays current through commits that change no code
`jois-code` apply, run and archive, and `jois-git` write-pr and update-pr, SHALL count a slice's `validation.md` or `review.md` as current when its commit is the newest one, or an ancestor of it with later changes only under `wiki/`, in the root `CLAUDE.md`, in that slice's own `ARCHIVED.md`, `source.json` or `tasks.md`, or deletions of its working files and `designs/` copies. Both folders of the slice SHALL count alike.

#### Scenario: Only the ticks were committed
- **WHEN** the only commit after the tested and reviewed commit changes the slice's tracked `tasks.md`
- **THEN** run does not validate again, archive asks no review question, and write-pr lists both records

#### Scenario: Code changed
- **WHEN** a later commit changes a source file as well as the slice's `tasks.md`
- **THEN** the records are out of date and the command names the source file

#### Scenario: Another task list changed
- **WHEN** a later commit changes the `tasks.md` of another slice or of an OpenSpec change
- **THEN** the records are out of date

#### Scenario: Archive deleted tracked plan files
- **WHEN** archive's commit deletes the slice's tracked `UC-<slice>.md` and `designs/` copies
- **THEN** the tested commit in `ARCHIVED.md` is still current

#### Scenario: Archive moved the slice
- **WHEN** archive's commit moves the slice from `slices/<slice>/` to `slices/archived/<slice>/`
- **THEN** the tested commit in `ARCHIVED.md` is still current and the PR stage goes on
