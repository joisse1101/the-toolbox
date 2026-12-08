# agent-model-choice Specification

## Purpose

Keeps one record of the model chosen for each agent and each orchestrator step, with the benchmark result behind it, so a model choice rests on evidence and the agent files follow it.

## Requirements

### Requirement: One record names every model choice
`toolkit/benchmark/model-choices.md` SHALL hold a table with one row for each agent in `toolkit/agents/` and each orchestrator step. A row SHALL give the step, the chosen model and the results rows (case, arm, date) that back it. A choice not yet measured SHALL read "baseline, not yet measured".

#### Scenario: Every agent listed
- **WHEN** the record is read
- **THEN** it SHALL have a row for `task-applier`, `code-validator`, `test-runner` and `jois-worker`

#### Scenario: Baseline marked
- **WHEN** a row has no measured result
- **THEN** its evidence cell SHALL read "baseline, not yet measured"

### Requirement: Agent files match the record
`check_toolkit.py` SHALL fail when the `model:` in an agent file differs from the model the record names for that agent, or when an agent has no row. The message SHALL name the agent, the file's model and the record's model. It SHALL NOT check the orchestrator-step rows, which are documentation.

#### Scenario: Model differs
- **WHEN** `code-validator.md` declares `haiku` and the record names `sonnet`
- **THEN** the check SHALL fail and name `code-validator`, `haiku` and `sonnet`

#### Scenario: Agent missing from the record
- **WHEN** an agent file has no row in the record
- **THEN** the check SHALL fail and name the agent

#### Scenario: Orchestrator row untouched
- **WHEN** an orchestrator-step row names a model
- **THEN** the check SHALL NOT compare it with any file

### Requirement: A choice changes only on a clear measured gain
A recorded model SHALL change only when all of these hold on one case: every run of the candidate and of the baseline is valid, each arm has at least five runs, no candidate run scores below the baseline's lowest quality, and the median cost gap is larger than the baseline's cost range. The change SHALL list the results rows in the record, and the agent file SHALL change in the same commit. Fewer runs MAY be run to explore but SHALL NOT change the record.

#### Scenario: Clear gain
- **WHEN** five valid runs per arm show no candidate run below the baseline's worst quality and a cost gap larger than the baseline's cost range
- **THEN** the record MAY name the candidate and SHALL cite the rows

#### Scenario: Too few runs
- **WHEN** an arm has fewer than five runs
- **THEN** the record SHALL keep the baseline

#### Scenario: One candidate run is worse
- **WHEN** one candidate run scores below the baseline's lowest quality
- **THEN** the record SHALL keep the baseline

#### Scenario: Any invalid run
- **WHEN** any run of the candidate or the baseline is invalid
- **THEN** the record SHALL NOT change

### Requirement: The record states how a change reaches the global copy
The record SHALL say that a changed agent model reaches the global copy in `~/.claude` only after a reinstall that the user approves.

#### Scenario: Reader checks the reach
- **WHEN** the record is read
- **THEN** it SHALL state that the global copy changes only after a reinstall the user approves

### Requirement: The subagent rule points to the record
The `jois-env-subagents` rule SHALL tell Claude that the chosen model of each toolkit agent is in the model-choice record and that an agent's model is changed there first. It SHALL keep its instruction to pass `model: sonnet` on an Agent call.

#### Scenario: Rule reader looks for the choice
- **WHEN** a session reads the rule to learn why an agent has a model
- **THEN** the rule SHALL name `toolkit/benchmark/model-choices.md`
