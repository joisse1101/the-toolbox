## MODIFIED Requirements

### Requirement: Run needs the OpenSpec stages installed
Before the first stage, the change form SHALL stop when the apply, verify or archive stage is not installed, as the requirement on finding a stage defines it. For a missing verify it SHALL say to add verify in `openspec config profile` and then to run `openspec update` from a folder that holds `openspec/`. The run SHALL NOT run either command or change the user's OpenSpec settings.

#### Scenario: Verify not installed
- **WHEN** the session's skill list names neither `openspec-verify-change` nor `opsx:verify`
- **THEN** the run names `openspec config profile` and `openspec update`, starts no stage, and runs neither command

### Requirement: Run drives the change stages from the main session
The change form SHALL start each stage with the Skill tool in the main session and SHALL NOT hand a stage to a subagent, because the stages start subagents of their own. Where this spec names `opsx:apply`, `opsx:verify` or `opsx:archive`, it means that stage, started as the requirement on finding a stage says. The run SHALL NOT implement a task or commit by itself.

#### Scenario: Stage started
- **WHEN** the run reaches the apply stage of `add-login` and `openspec-apply-change` is installed
- **THEN** it calls the Skill tool on `openspec-apply-change` with `add-login` and dispatches no task agent itself

## ADDED Requirements

### Requirement: Run finds each stage as an OpenSpec 2 skill or an OpenSpec 1 command
A stage SHALL count as installed when the session's list of available skills names its OpenSpec 2 skill `openspec-<stage>-change` or its OpenSpec 1 command `opsx:<stage>`. The run SHALL read no file to decide this. It SHALL start the skill when the list names it, and the command only when the list names the command alone.

#### Scenario: Reads outside the project blocked
- **WHEN** the session's skill list names `openspec-verify-change` and the user's settings block reads outside the project
- **THEN** the run counts verify as installed without reading any file

#### Scenario: Both installed
- **WHEN** the skill list names both `openspec-verify-change` and `opsx:verify`
- **THEN** the run starts `openspec-verify-change`

#### Scenario: OpenSpec 1 only
- **WHEN** the skill list names `opsx:archive` and no `openspec-archive-change`
- **THEN** the run starts `opsx:archive` with the argument `<name> run`
