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
