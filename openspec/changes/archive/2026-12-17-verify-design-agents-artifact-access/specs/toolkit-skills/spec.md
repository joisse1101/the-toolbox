# Spec Delta

## MODIFIED Requirements

### Requirement: Task agent builds against the task's artboards
When a task in the brief carries a `Design` line, the agent SHALL read each artboard before it writes any code for that task: the saved copy the brief names for it, with `Read`, or, only when the brief names no copy, the link, with the `Artifact` tool or, in a session that has no tool of that name, with `mcp__claude-artifacts__read_file`. It SHALL build the screen's layout, copy and behaviour to match, reusing the artboard's markup where it fits the project's code or translating it into the project's own components. Its report SHALL name the artboards it read per task and whether each came from a copy or a link. A file that a read saves SHALL go under `.scratch/`, and the agent SHALL NOT commit or place an artboard file, or a screenshot of one, in the repo.

#### Scenario: Task with a design line
- **WHEN** a task's `Design` line names a desktop and a mobile artboard and the brief names a copy of each
- **THEN** the agent reads both copies before editing, opens no link, builds to match them, and its report names both as read from a copy

#### Scenario: No copy named
- **WHEN** the brief names no copy for an artboard of a task's `Design` line
- **THEN** the agent opens that artboard's link with the `Artifact` tool, or with `mcp__claude-artifacts__read_file` in a session that has no tool of that name, as before

#### Scenario: Artboard cannot be opened
- **WHEN** a copy cannot be read, or an artboard link with no copy fails to open, or the session has neither read tool
- **THEN** the agent writes no code for that task and ends its report with `blocked:` naming the copy or link and the error

#### Scenario: Artboard and task disagree
- **WHEN** an artboard shows a behaviour that the task's criterion does not describe
- **THEN** the agent stops and reports `blocked:` naming the artboard and the difference, and does not choose one itself

#### Scenario: Markup adapted into a component
- **WHEN** the agent builds a screen by adapting an artboard's markup into a component of the project
- **THEN** the component is ordinary code of the change, and no artboard file appears in `git status`
