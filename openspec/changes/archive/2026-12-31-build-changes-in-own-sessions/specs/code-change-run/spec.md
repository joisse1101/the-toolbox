# Spec Delta

## ADDED Requirements

### Requirement: Run has an unattended change form
`/jois-code:run change <name> --unattended` SHALL ask the user nothing, neither in the run nor in a stage it started. It SHALL answer a question from a line of the change's `decisions.md` that ends with "answered by the user before the run", or from a default that run mode defines. Every other question SHALL be a stop. Without the flag, the change form SHALL work as before.

#### Scenario: Question without a default
- **WHEN** apply asks to choose between two approaches and `decisions.md` holds no answer
- **THEN** the run stops and does not wait

#### Scenario: Answer from before the run
- **WHEN** `decisions.md` holds the user's answer to that question
- **THEN** the run uses it and goes on

#### Scenario: No name
- **WHEN** the form is started with the flag and no name
- **THEN** it stops at its checks and asks nothing

### Requirement: Unattended run ends with a result line
The last line of an unattended run SHALL be `Ready: <name>` once the change is archived and nothing of it is uncommitted, and otherwise `Blocked at <stage>: <reason or question>`, where the stage is `apply`, `verify`, `archive` or `checks`. A question SHALL keep its options in the line. The run SHALL first wait for or stop every background agent that a stage started.

#### Scenario: Change archived
- **WHEN** archive has committed `add-login`
- **THEN** the last line is `Ready: add-login`

#### Scenario: Check fails
- **WHEN** the change fails `openspec validate add-login --strict`
- **THEN** the last line starts with `Blocked at checks:`

### Requirement: Unattended run records what verify left
Before archive, an unattended run SHALL log the warnings and suggestions of its last verify as one `run:` bullet in the change's `decisions.md`, because nobody reads its session. It SHALL write no such bullet when verify reported none.

#### Scenario: One warning
- **WHEN** the last verify reports one WARNING and no CRITICAL issue
- **THEN** the archived `decisions.md` names that warning
