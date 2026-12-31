# Spec Delta

## MODIFIED Requirements

### Requirement: Commands that another command starts omit the flag
The Skill tool refuses a command with the flag, so these SHALL NOT need it: `jois-code:validate`, `jois-code:review`, `jois-code:apply`, `jois-code:archive`, `jois-code:run`, `jois-code:run-slices`, `jois-code:run-changes`, `jois-git:write-pr` and `jois-git:update-pr`. The docs check SHALL hold that list in one place.

#### Scenario: Stage commands of the run
- **WHEN** the docs check reads `apply.md`, `archive.md`, `write-pr.md` and `update-pr.md`
- **THEN** it SHALL NOT require the flag on them

#### Scenario: Run started by take-it-away
- **WHEN** the docs check reads `run.md` and `take-it-away.md`
- **THEN** it SHALL require the flag on `take-it-away.md` and not on `run.md`

#### Scenario: Slice queue started by take-it-away
- **WHEN** the docs check reads `run-slices.md`
- **THEN** it SHALL NOT require the flag on it

#### Scenario: Change queue started by take-it-away
- **WHEN** the docs check reads `run-changes.md`
- **THEN** it SHALL NOT require the flag on it
