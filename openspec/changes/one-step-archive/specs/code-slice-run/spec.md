# Spec Delta

## MODIFIED Requirements

### Requirement: Run picks the next stage from the slice folder
Before each stage, the run SHALL read the slice folder and pick the stage by the same rules as the "Which command is next" table of the Story to Code page: fix for an open bug or quality entry of `review-comments.md`, apply for an unticked task, validate for a missing, failed or out-of-date `validation.md`, then archive for a validated slice with no `ARCHIVED.md` since the latest code commit, then the PR stage.

#### Scenario: Fresh slice
- **WHEN** the run starts on a slice whose tasks are all unticked
- **THEN** it runs apply first, then validate, then archive, then write-pr, reading the folder again before each one

#### Scenario: Resumed after a stop
- **WHEN** the run starts on a slice whose tasks are all ticked and whose `validation.md` is current with `Validated: yes`
- **THEN** it skips apply and validate and runs archive first

#### Scenario: Reduced slice ready for the PR
- **WHEN** the slice folder is reduced and the tested commit in `ARCHIVED.md` is current
- **THEN** the run goes to the PR stage

#### Scenario: Reduced slice
- **WHEN** the slice folder is reduced and code changed after the tested commit
- **THEN** the run says the slice is archived, names the restore command and runs no stage

#### Scenario: Fix before the rest
- **WHEN** triage restored the slice and `review-comments.md` holds an open quality entry
- **THEN** the run runs apply in fix mode first, because that row comes before every other

#### Scenario: Only the ticks were committed after validation
- **WHEN** every task is ticked, `validation.md` says `Validated: yes`, and the only commit after its tested commit changes the slice's `tasks.md`
- **THEN** the run does not validate again and runs archive

## ADDED Requirements

### Requirement: Run goes to the PR stage from a reduced slice
For a reduced slice whose `ARCHIVED.md` names a current tested commit, the run SHALL start the PR stage: update-pr, or write-pr when the branch has no open PR. With an older tested commit it SHALL run no stage.

#### Scenario: No open PR yet
- **WHEN** the slice is reduced, its tested commit is current and the branch has no open PR
- **THEN** the run starts write-pr
