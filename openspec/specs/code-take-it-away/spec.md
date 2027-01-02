# code-take-it-away Specification

## Purpose

Turns a plan that the user and Claude agreed in the conversation into OpenSpec changes and runs them to committed branches, so the user hands the work over once instead of typing each stage.

## Requirements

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

### Requirement: Take-it-away checks once before writing
Before the first write, the command SHALL show in one message each change's name, scope and dependencies, the run order, and every open decision. A decision is open when the plan does not settle it and the answer changes scope, behaviour, compatibility or acceptance criteria. The command SHALL ask only when a decision is open.

#### Scenario: Nothing open
- **WHEN** the plan settles every decision
- **THEN** the message is shown and the command writes the changes without waiting

#### Scenario: Open decisions
- **WHEN** two decisions are open
- **THEN** both are asked at once, and nothing is written until the user answers

#### Scenario: Name already taken
- **WHEN** a planned change name already has a change folder or a `feat/<name>` branch
- **THEN** the message lists it as an open decision: continue that change or use another name

### Requirement: Take-it-away asks no planning question afterwards
After the check message and its answers, the command SHALL NOT ask the user about the content of a change. It SHALL pick a default and append one bullet for it to that change's `decisions.md`, in the format `- take-it-away: <question> | <options> | <choice> | <reason>`.

#### Scenario: Gap found while writing
- **WHEN** writing a design raises a choice the plan did not cover
- **THEN** the command chooses, logs the bullet and goes on

### Requirement: Take-it-away writes proposals first
The command SHALL create each change with the `openspec` command-line tool and SHALL follow that tool's instructions and the project's rules for each artifact. It SHALL write the `proposal.md` of every change before any other artifact, and SHALL then write the rest in run order. It SHALL NOT rewrite an artifact that already exists.

#### Scenario: Optional artifact
- **WHEN** the tool lists a design as optional for a small change
- **THEN** the command writes a short one, so that archive asks nothing

#### Scenario: Three changes
- **WHEN** the plan holds three changes
- **THEN** all three `proposal.md` files exist before the first spec file is written

#### Scenario: Rerun after an interruption
- **WHEN** the command is run again and a change already has its `proposal.md`
- **THEN** only that change's missing artifacts are written

### Requirement: Take-it-away writes dependencies the run accepts
Each proposal SHALL name the changes it needs on a `Depends on:` line. When two independent changes change the same capability, the later one SHALL depend on the earlier one. The dependencies of each change SHALL depend on one another in a chain, so that one branch can hold them all.

#### Scenario: Shared capability
- **WHEN** `add-a` and `add-b` are independent and both change the spec `login`
- **THEN** `add-b` gets `Depends on: add-a` and the choice is logged

#### Scenario: Two unrelated dependencies
- **WHEN** `add-c` needs `add-a` and `add-b`, which need neither one another
- **THEN** the command adds a dependency between `add-a` and `add-b` and logs it

### Requirement: Take-it-away leaves out a change that fails the check
The command SHALL run `openspec validate <name> --strict` on each change and SHALL correct its artifacts at most twice. A change that still fails, and every change that depends on it, SHALL be left out of the run and named with the reason. Its files SHALL stay on disk. When no change is left, the command SHALL start no run.

#### Scenario: One change fails
- **WHEN** `add-a` still fails, `add-b` depends on it and `add-c` passes
- **THEN** only `add-c` runs, and `add-a` and `add-b` are named with the reason

### Requirement: Take-it-away hands over to the changes run
The command SHALL print the command line that resumes the run, then SHALL start `jois-code:run-changes` with the names in run order. After the run's ready list it SHALL name the changes it left out.

#### Scenario: All changes pass
- **WHEN** `add-a` and `add-b` pass the check
- **THEN** the run starts with `add-a add-b`, and the user types nothing

#### Scenario: One change
- **WHEN** the plan holds one change
- **THEN** it is handed over in the same way and built in its own session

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
