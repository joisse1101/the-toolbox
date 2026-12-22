# Spec Delta

## ADDED Requirements

### Requirement: A result file stays current through commits that change no code
`jois-code` apply, run and archive, and `jois-git` write-pr and update-pr, SHALL count a slice's `validation.md` or `review.md` as current when its commit is the newest one, or an ancestor of it with later changes only under `wiki/`, in the root `CLAUDE.md`, or in that slice's own `ARCHIVED.md`, `source.json` or `tasks.md`.

#### Scenario: Only the ticks were committed
- **WHEN** the only commit after the tested and reviewed commit changes the slice's tracked `tasks.md`
- **THEN** run does not validate again, archive asks no review question, and write-pr lists both records

#### Scenario: Code changed
- **WHEN** a later commit changes a source file as well as the slice's `tasks.md`
- **THEN** the records are out of date and the command names the source file

#### Scenario: Another task list changed
- **WHEN** a later commit changes the `tasks.md` of another slice or of an OpenSpec change
- **THEN** the records are out of date
