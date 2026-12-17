# Spec Delta

## ADDED Requirements

### Requirement: Design agents can be checked for artifact access
The toolkit SHALL define a repeatable check that dispatches one `artboard-reviewer` and one `ui-designer` against a private mock claude.ai canvas (mock content only, its link kept only in `.scratch/` and in conversation) and records, per agent, whether the artboard read succeeded and the reason when it did not. The check SHALL never use a real canvas, a real user artifact or a real link.

#### Scenario: Both reads work
- **WHEN** the check runs with a mock canvas and both agents can read an artboard
- **THEN** the record shows one success per agent, with the call each used

#### Scenario: A read fails
- **WHEN** an agent cannot read the mock artboard
- **THEN** the record names the agent and the reason, such as the tool not being available, a permission prompt, a tool that is deferred and not loaded, a wrong call or an unwritable save path

### Requirement: A failed artboard read is reported loudly and stops the loop
The `artboard-reviewer` SHALL start its report with a read-failure line when any artboard read failed, naming each artboard and the reason, and SHALL end with the line `done: <n> artboards read, <f> reads failed, <k> design problems, <j> request problems`. The main session SHALL NOT treat a round as clean when a reviewer's `done:` line counts any failed read, when its report has no `done:` line, when `<n>` is lower than the number of artboards it was sent (without the pending deletions), or when it reports its lens as `could not check`; one such reviewer is enough, whatever the other reports. It SHALL then stop the loop, put the failure first in its report, ahead of the canvas link, resume the designer no further, ask no deletion question, and list every finding of the round as open and every pending deletion as still pending.

#### Scenario: One artboard cannot be read
- **WHEN** a read fails for one listed artboard
- **THEN** the report's first line says a read failed, lists the artboard and the reason, and the `done:` line gives `<f>` as 1

#### Scenario: All reads fail
- **WHEN** no listed artboard can be read
- **THEN** the report says no review took place, and the findings list is not written as "empty"

#### Scenario: The loop stops on a failed read
- **WHEN** a reviewer's `done:` line counts one or more failed reads
- **THEN** the main session runs no further round, and the report starts with the failure

#### Scenario: A reviewer returns no done line
- **WHEN** a reviewer's report has no `done:` line, or its `<n>` is lower than the number of artboards it was sent
- **THEN** the round is not clean, and the loop stops as for a failed read

#### Scenario: After the stop
- **WHEN** the loop has stopped on a failed read
- **THEN** the main session does not resume the designer and does not ask the deletion question, and the report lists every finding as open and every pending deletion as still pending, with the undo point kept after the failure

### Requirement: The working read call is documented in the agent
Each agent that opens an artboard link (`artboard-reviewer`, `ui-designer`, `ui-reviewer`, `code-validator`, `task-applier`) SHALL state both read calls: the `Artifact` tool with `action: read`, and, in a session that has no tool of that name, `mcp__claude-artifacts__read_file` with the canvas link as `slug` and the same `path`. An agent SHALL report that the session cannot open a link only when it has neither. The `ui-designer` SHALL also state the calls that read the version, edit, add and remove in such a session.

#### Scenario: The agent file shows the call
- **WHEN** an agent file is read
- **THEN** it gives the read arguments for both tools, the save folder under `.scratch/` for the `Artifact` call, and what to report when the call fails

#### Scenario: Session with only the replacement tools
- **WHEN** an agent must open an artboard link and the session has the `mcp__claude-artifacts__*` tools but no `Artifact` tool
- **THEN** the agent reads the artboard with `read_file` and does not report a missing tool

### Requirement: A design run starts with either set of canvas tools
The `jois-design` and `jois-story-design` skills SHALL treat the `mcp__claude-artifacts__*` tools as the `Artifact` tool, and SHALL stop for a missing canvas tool only when the session has neither.

#### Scenario: Only the replacement tools
- **WHEN** a design run starts in an interactive session that has the `mcp__claude-artifacts__*` tools and no `Artifact` tool
- **THEN** the skill runs the design loop

#### Scenario: Neither
- **WHEN** a design run starts in a session with neither
- **THEN** the skill says that a design run needs an interactive session and publishes nothing

## MODIFIED Requirements

### Requirement: The toolkit ships an artboard-reviewer agent
The toolkit SHALL include an agent `artboard-reviewer`, the single file `toolkit/agents/artboard-reviewer.md`, on the model `model-choices.md` names for it (starting as `sonnet`), with the tools `Read`, `Grep`, `Glob` and `Artifact` and `jois-design-ui-principles` under `skills:`. Its brief SHALL name one lens, `visual` or `ux`, and the loop SHALL start one per lens each round.

#### Scenario: One round
- **WHEN** a review round starts
- **THEN** the main session starts two `artboard-reviewer` agents in one message, one with the `visual` lens and one with the `ux` lens
