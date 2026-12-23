# Spec Delta

## REMOVED Requirements

### Requirement: Commands are hidden from the session context
**Reason**: `jois-code:run` joins the exception list, and the requirement text is too long for the strict check.
**Migration**: It is split into "Commands stay out of the session listing" and "Commands that another command starts omit the flag", which keep its rules and scenarios.

## ADDED Requirements

### Requirement: Commands stay out of the session listing
Every command file under `toolkit/commands/` SHALL declare `disable-model-invocation: true` in its frontmatter, so its description is not loaded into a new session while the user can still run it by name. The exceptions are in "Commands that another command starts omit the flag". Skills and the `/opsx:*` commands are not covered. The docs check SHALL fail and name any other command file without the flag.

#### Scenario: Command is hidden but runnable
- **WHEN** a new session starts with the commands installed
- **THEN** no description of a command outside the exception list SHALL appear in `/context`, and typing `/jois-git:stage` SHALL still run it

#### Scenario: Flag is missing
- **WHEN** a command file under `toolkit/commands/` outside the exception list lacks the flag
- **THEN** the docs check SHALL fail and name the file

#### Scenario: Triage keeps the flag
- **WHEN** the docs check reads `triage.md`
- **THEN** it SHALL fail if the flag is missing, because triage is not in the exception list

### Requirement: Commands that another command starts omit the flag
The Skill tool refuses a command with the flag, so these SHALL NOT need it: `jois-code:validate`, `jois-code:review`, `jois-code:apply`, `jois-code:archive`, `jois-code:run`, `jois-git:write-pr` and `jois-git:update-pr`. The docs check SHALL hold that list in one place.

#### Scenario: Stage commands of the run
- **WHEN** the docs check reads `apply.md`, `archive.md`, `write-pr.md` and `update-pr.md`
- **THEN** it SHALL NOT require the flag on them

#### Scenario: Run started by take-it-away
- **WHEN** the docs check reads `run.md` and `take-it-away.md`
- **THEN** it SHALL require the flag on `take-it-away.md` and not on `run.md`
