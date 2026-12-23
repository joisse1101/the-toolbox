# Spec Delta

## ADDED Requirements

### Requirement: Run can end before the PR stage
With `--no-pr` after the slice, `/jois-code:run slice` SHALL end when the slice is archived, its tested commit is current and nothing of it is uncommitted. It SHALL start neither write-pr nor update-pr. Its last line SHALL be `Ready: <backlog>/<slice>`.

#### Scenario: Slice archived
- **WHEN** archive has committed in a run with `--no-pr`
- **THEN** the run prints `Ready: habits/streaks` and starts no PR stage

#### Scenario: Already reduced
- **WHEN** the run starts with `--no-pr` on a reduced slice whose tested commit is current
- **THEN** it runs no stage and prints the `Ready:` line

#### Scenario: Without the flag
- **WHEN** the run starts without `--no-pr`
- **THEN** it goes on to the PR stage as before

### Requirement: Run asks nothing with --no-pr
With `--no-pr` the run SHALL NOT wait for an answer. A question that has no run-mode default and no answer in the slice's `decisions.md` SHALL be a stop. At any stop its last line SHALL be `Blocked at <stage>: <reason or question>`.

#### Scenario: Question with no default
- **WHEN** a stage asks a question that has no default
- **THEN** the run ends with `Blocked at apply:` and the question, and does not wait

#### Scenario: Answered beforehand
- **WHEN** `decisions.md` holds the user's answer to that question
- **THEN** the run uses the answer and goes on
