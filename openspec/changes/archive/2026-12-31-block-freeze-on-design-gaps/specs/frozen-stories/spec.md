# Spec Delta

## ADDED Requirements

### Requirement: Only a story with a finished design is frozen
The freeze writer SHALL freeze a story only when it is marked as needing no design, or when its rows in `design-index.csv` match its title and criteria and hold no design gap. A design gap is a criterion with no artboard, or a failure criterion with no error-state artboard, that is not marked `no-screen`. The writer SHALL refuse any other story, leave it not frozen, and still freeze the other stories of the request.

#### Scenario: Criterion with no artboard
- **WHEN** the writer is asked to freeze two ready stories and one has a criterion with no artboard
- **THEN** the other story is frozen and the first stays not frozen

#### Scenario: Story with no design
- **WHEN** the writer is asked to freeze an unmarked story that has no row in the design index, or the backlog has no design index
- **THEN** it refuses the story

#### Scenario: Story changed after its design
- **WHEN** a criterion of the story was reworded after its rows were written
- **THEN** the writer refuses the story

#### Scenario: Story marked as needing no design
- **WHEN** a ready story is marked as needing no design and has no rows
- **THEN** the writer freezes it

#### Scenario: No-screen criterion
- **WHEN** the only criterion of a ready story without an artboard is marked `no-screen`
- **THEN** the writer freezes the story

### Requirement: A design refusal names every reason
When the writer refuses a story for its design, its reply SHALL name the story, each criterion with a gap and what that criterion lacks, or say that the story has no design or changed after it. A check run SHALL report the same refusals and write nothing.

#### Scenario: Two gaps in one story
- **WHEN** a story has a criterion with no artboard and a failure criterion with no error-state artboard
- **THEN** the reply names both criteria, each with what it lacks

#### Scenario: Check run
- **WHEN** the writer is run with `--check` on a story with a design gap
- **THEN** it reports the refusal and the backlog is unchanged

### Requirement: An unreadable design index stops the freeze
When `design-index.csv` cannot be read and the request names a story whose design must be checked, the writer SHALL freeze nothing and SHALL name the file and the reason.

#### Scenario: Damaged row
- **WHEN** the design index has a row that cannot be parsed and the request names an unmarked story that is not frozen
- **THEN** the writer names the file and the row, and no story is frozen

#### Scenario: Only marked stories
- **WHEN** the design index cannot be parsed and every story of the request is marked as needing no design
- **THEN** the stories are frozen

## MODIFIED Requirements

### Requirement: Only a ready story is frozen
A story SHALL be **ready** when it has no open clarification (a `Q<n>:` whose `A<n>:` is empty, as `story-clarifications` defines). The freeze writer SHALL refuse a story that is not ready, leave it not frozen, and name its open questions in its reply, as it does for a story with no ID. It SHALL still freeze the other stories of the same request. A story with no pairs, or with every answer filled in, is ready.

#### Scenario: Open question refuses the freeze
- **WHEN** the writer is asked to freeze two stories with finished designs and one has a clarification with an empty answer
- **THEN** the other story is frozen, the first stays not frozen, and the reply names the first story and its open question

#### Scenario: Cleared story freezes
- **WHEN** the writer is asked to freeze a story whose every clarification is answered and whose design is finished
- **THEN** the story is frozen

#### Scenario: Check run reports the same refusal
- **WHEN** the writer is run with `--check` on a story with an open clarification
- **THEN** it reports the refusal and writes nothing
