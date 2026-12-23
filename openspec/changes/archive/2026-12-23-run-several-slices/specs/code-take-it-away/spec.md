# Spec Delta

## MODIFIED Requirements

### Requirement: Only the user starts take-it-away
The command `/jois-code:take-it-away` SHALL be started only by the user. It SHALL take its plan from the conversation, and any text after the command SHALL count as part of that plan, unless its first word is `slices`. It SHALL push nothing and open no PR.

#### Scenario: Hidden from Claude
- **WHEN** the front matter of the command file is read
- **THEN** it carries `disable-model-invocation: true`

#### Scenario: No plan in the conversation
- **WHEN** the user runs the command in a new session with no text after it
- **THEN** it says to agree a plan first and writes nothing

#### Scenario: Slices word hands over
- **WHEN** the user runs `/jois-code:take-it-away slices habits`
- **THEN** the command writes no OpenSpec change and starts `jois-code:run-slices` with the argument `habits`
