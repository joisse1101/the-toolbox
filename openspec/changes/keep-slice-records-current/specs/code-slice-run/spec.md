# Spec Delta

## MODIFIED Requirements

### Requirement: Run picks the next stage from the slice folder
Before each stage, the run SHALL read the slice folder and pick the stage by the same rules as the "Which command is next" table of the Story to Code page: fix for an open bug or quality entry of `review-comments.md`, apply for an unticked task, validate for a missing, failed or out-of-date `validation.md`, archive for a validated slice with no `ARCHIVED.md` since the latest code commit, and write-pr (or update-pr, as the run refreshes the open PR requirement says) after that.

#### Scenario: Fresh slice
- **WHEN** the run starts on a slice whose tasks are all unticked
- **THEN** it runs apply first, then validate, then archive, then write-pr, reading the folder again before each one

#### Scenario: Resumed after a stop
- **WHEN** the run starts on a slice whose tasks are all ticked and whose `validation.md` is current with `Validated: yes`
- **THEN** it skips apply and validate and runs archive first

#### Scenario: Reduced slice
- **WHEN** the slice folder holds only `ARCHIVED.md` and `source.json`
- **THEN** the run says the slice is archived and runs no stage

#### Scenario: Fix before the rest
- **WHEN** the slice is archived and validated and `review-comments.md` holds an open quality entry
- **THEN** the run runs apply in fix mode first, because that row comes before every other

#### Scenario: Only the ticks were committed after validation
- **WHEN** every task is ticked, `validation.md` says `Validated: yes`, and the only commit after its tested commit changes the slice's `tasks.md`
- **THEN** the run does not validate again and runs archive
