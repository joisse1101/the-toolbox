# Spec Delta

## MODIFIED Requirements

### Requirement: Only the user starts take-it-away
The command `/jois-code:take-it-away` SHALL be started only by the user. It SHALL take its plan from the conversation, and any text after the command SHALL count as part of that plan, unless its first word is `slices` or `changes`. It SHALL push nothing and open no PR.

#### Scenario: Hidden from Claude
- **WHEN** the front matter of the command file is read
- **THEN** it carries `disable-model-invocation: true`

#### Scenario: No plan in the conversation
- **WHEN** the user runs the command in a new session with no text after it
- **THEN** it says to agree a plan first and writes nothing

#### Scenario: Slices word hands over
- **WHEN** the user runs `/jois-code:take-it-away slices habits`
- **THEN** the command writes no OpenSpec change and starts `jois-code:run-slices` with the argument `habits`

#### Scenario: Changes word hands over
- **WHEN** the user runs `/jois-code:take-it-away changes add-a add-b`
- **THEN** the command writes no OpenSpec change and starts `jois-code:run-changes` with the argument `add-a add-b`

### Requirement: Take-it-away checks the project first
Before it writes anything, the command SHALL stop and name the reason when the project has no OpenSpec root, or when the apply, verify or archive stage, `jois-code:run` or `jois-code:run-changes` cannot be started in this session. An edit or an untracked file outside `openspec/changes/` SHALL NOT stop it, but it SHALL say that the build does not contain it.

#### Scenario: Verify not installed
- **WHEN** the session lists no verify stage
- **THEN** the command names the missing stage and creates no change

#### Scenario: Unrelated edit
- **WHEN** a tracked file outside `openspec/changes/` is edited
- **THEN** the command names the file as not part of the build and goes on

### Requirement: Take-it-away hands over to the changes run
The command SHALL print the command line that resumes the run, then SHALL start `jois-code:run-changes` with the names in run order. After the run's ready list it SHALL name the changes it left out.

#### Scenario: All changes pass
- **WHEN** `add-a` and `add-b` pass the check
- **THEN** the run starts with `add-a add-b`, and the user types nothing

#### Scenario: One change
- **WHEN** the plan holds one change
- **THEN** it is handed over in the same way and built in its own session

## ADDED Requirements

### Requirement: Take-it-away builds plans that already exist
When the conversation planned slices or OpenSpec changes that already exist, the command SHALL write no new proposal, SHALL show the list and SHALL hand it to `jois-code:run-slices` or `jois-code:run-changes`. When the conversation holds both kinds, or an existing plan and new work, it SHALL ask which to build.

#### Scenario: Changes were proposed in the conversation
- **WHEN** `add-a` was proposed in this conversation and the user runs the command with no text
- **THEN** it lists `add-a`, writes no proposal and starts `jois-code:run-changes` with `add-a`

#### Scenario: Slices were planned in the conversation
- **WHEN** the slice `habits/streaks` was planned in this conversation
- **THEN** it lists the slice and starts `jois-code:run-slices` with `habits/streaks`

#### Scenario: Both kinds
- **WHEN** the conversation planned a slice and proposed a change
- **THEN** the command asks which to build and starts nothing before the answer
