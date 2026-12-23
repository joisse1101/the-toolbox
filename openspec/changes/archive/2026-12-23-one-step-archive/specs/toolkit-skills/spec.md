# Spec Delta

## MODIFIED Requirements

### Requirement: PR body carries the run's decisions
When a slice of the branch has decisions, read from `decisions.md` or, for a reduced slice, from `ARCHIVED.md`, `/jois-git:write-pr` and `/jois-git:update-pr` SHALL add a "Decisions made without review" subsection to the PR body, with one bullet per entry naming the stage, the choice and the reason. A branch whose slices have none SHALL get no such subsection.

#### Scenario: Run made choices
- **WHEN** the branch's reduced slice has two decisions from archive in `ARCHIVED.md`
- **THEN** the PR body has the subsection with those two entries

#### Scenario: No decisions
- **WHEN** no slice of the branch has any
- **THEN** the PR body has no "Decisions made without review" subsection

### Requirement: PR body states the slice's scope
For each slice of the branch, the PR body SHALL have a "Scope" subsection listing each story by Title with its acceptance criteria ids as in scope, and as out of scope the open questions and the non-functional and security rules that no task's `Verify:` line names. It SHALL read them from `UC-<slice>.md` when present and from `ARCHIVED.md` otherwise.

#### Scenario: Slice with an uncovered rule
- **WHEN** the slice has two stories and one security rule that no `Verify:` line names
- **THEN** the Scope subsection lists both stories with their AC ids as in scope and that rule as out of scope

#### Scenario: Reduced slice
- **WHEN** the slice folder is reduced and `ARCHIVED.md` holds a scope
- **THEN** the Scope subsection lists the same in and out of scope from it

#### Scenario: Slice reduced before the record held a scope
- **WHEN** `ARCHIVED.md` holds no scope
- **THEN** the subsection lists the story Titles and no out-of-scope list

### Requirement: A result file stays current through commits that change no code
`jois-code` apply, run and archive, and `jois-git` write-pr and update-pr, SHALL count a slice's `validation.md` or `review.md` as current when its commit is the newest one, or an ancestor of it with later changes only under `wiki/`, in the root `CLAUDE.md`, in that slice's own `ARCHIVED.md`, `source.json` or `tasks.md`, or deletions of its working files and `designs/` copies.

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
