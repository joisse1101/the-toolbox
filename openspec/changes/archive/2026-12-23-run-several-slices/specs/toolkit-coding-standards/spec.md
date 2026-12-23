# Spec Delta

## MODIFIED Requirements

### Requirement: Commits wait for passing checks
The jois-git-commit-hygiene rule SHALL forbid committing while the project's build, type-check or tests fail, unless the commit is the fix. The one other exception SHALL be the work-in-progress commit that `/jois-code:run changes` makes for a blocked change, or `/jois-code:run-slices` for a blocked slice, on that change's or slice's own branch.

#### Scenario: Red build blocks a commit
- **WHEN** the project's build or tests fail
- **THEN** Claude SHALL NOT propose or make a commit until they pass, unless the commit is the fix itself or the work-in-progress commit of a blocked change in `/jois-code:run changes` or of a blocked slice in `/jois-code:run-slices`

#### Scenario: Blocked change keeps its work
- **WHEN** `/jois-code:run changes` finds a change blocked with uncommitted edits and failing checks
- **THEN** it SHALL commit them on `feat/<name>` with a subject that starts with `wip`, and SHALL NOT push

#### Scenario: Blocked slice keeps its work
- **WHEN** `/jois-code:run-slices` finds a slice blocked with uncommitted edits and failing checks
- **THEN** it SHALL commit them on `feat/<slice>` with a subject that starts with `wip`, and SHALL NOT push
