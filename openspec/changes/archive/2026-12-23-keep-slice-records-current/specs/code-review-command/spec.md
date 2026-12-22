# Spec Delta

## ADDED Requirements

### Requirement: A slice review records review.md
For `slice <backlog>/<slice>`, when the static check ran and no tracked file outside the data folder has an uncommitted edit, the command SHALL write the slice's `review.md` in the format apply writes, with the newest commit, `Fix rounds: 0`, and each open finding or `not met` verdict under `## Known, not fixed` as open at this review. Otherwise it SHALL write no `review.md` and say why.

#### Scenario: Review run again after a new commit
- **WHEN** the user runs the slice review after a code commit made since `review.md` was written
- **THEN** `review.md` names the newest commit, and write-pr lists the review

#### Scenario: Uncommitted code
- **WHEN** a source file has an uncommitted edit
- **THEN** the report is printed, `review.md` is left as it was, and the command says why

#### Scenario: Static check did not run
- **WHEN** the static check does not run
- **THEN** `review.md` is left as it was

#### Scenario: PR or change target
- **WHEN** the target is a PR number or `change <name>`
- **THEN** no `review.md` is written

#### Scenario: Started by apply
- **WHEN** apply starts the slice review and finishes its review step
- **THEN** the `review.md` that apply writes replaces the one the review wrote
