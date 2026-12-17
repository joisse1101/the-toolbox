## MODIFIED Requirements

### Requirement: Run takes one slice
The command `/jois-code:run` SHALL work on one slice and SHALL accept the same argument forms as `/jois-code:apply`. When the argument does not name exactly one slice, it SHALL ask the user with AskUserQuestion and SHALL run no stage until the user answers. An argument that starts with the word `change` SHALL NOT be read as a slice: the run SHALL follow the change form that the `code-change-run` spec defines instead.

#### Scenario: Slice form
- **WHEN** the user runs `/jois-code:run slice habits/streaks`
- **THEN** the run works on the slice `streaks` of the backlog `habits`

#### Scenario: Unclear argument
- **WHEN** the user runs `/jois-code:run habits` and the backlog has two slices with unticked tasks
- **THEN** the run lists them, asks which one, and runs no stage until the user answers

#### Scenario: Change word hands over
- **WHEN** the user runs `/jois-code:run change add-login`
- **THEN** the run looks for no slice and follows the change form for the OpenSpec change `add-login`
