# Spec Delta

## MODIFIED Requirements

### Requirement: Task agent builds against the task's artboards
When a task in the brief carries a `Design` line, the agent SHALL read each artboard before it writes any code for that task: the saved copy the brief names for it, with `Read`, or, only when the brief names no copy, the link, with the `Artifact` tool. It SHALL build the screen's layout, copy and behaviour to match, reusing the artboard's markup where it fits the project's code or translating it into the project's own components. Its report SHALL name the artboards it read per task and whether each came from a copy or a link. A file that a read saves SHALL go under `.scratch/`, and the agent SHALL NOT commit or place an artboard file, or a screenshot of one, in the repo.

#### Scenario: Task with a design line
- **WHEN** a task's `Design` line names a desktop and a mobile artboard and the brief names a copy of each
- **THEN** the agent reads both copies before editing, opens no link, builds to match them, and its report names both as read from a copy

#### Scenario: No copy named
- **WHEN** the brief names no copy for an artboard of a task's `Design` line
- **THEN** the agent opens that artboard's link with the `Artifact` tool, as before

#### Scenario: Artboard cannot be opened
- **WHEN** a copy cannot be read, or an artboard link with no copy fails to open
- **THEN** the agent writes no code for that task and ends its report with `blocked:` naming the copy or link and the error

#### Scenario: Artboard and task disagree
- **WHEN** an artboard shows a behaviour that the task's criterion does not describe
- **THEN** the agent stops and reports `blocked:` naming the artboard and the difference, and does not choose one itself

#### Scenario: Markup adapted into a component
- **WHEN** the agent builds a screen by adapting an artboard's markup into a component of the project
- **THEN** the component is ordinary code of the change, and no artboard file appears in `git status`

### Requirement: Apply carries the design lines into the brief
`/jois-code:apply` SHALL copy each task's `Design` line into the brief unchanged with the rest of the task, and SHALL NOT drop, shorten or paraphrase it. For each artboard of the line that the slice read script reports a copy for, apply SHALL add the copy's path beside the line, so the agent reads the copy and not the live canvas.

#### Scenario: Group with screen tasks
- **WHEN** apply dispatches a group whose tasks carry `Design` lines
- **THEN** each task in the brief holds its `Design` line exactly as `tasks.md` holds it

#### Scenario: Copies added to the brief
- **WHEN** the read script reports a copy for each artboard of a task's `Design` line
- **THEN** the brief gives that task the path of each copy next to its `Design` line

#### Scenario: Artboard with no copy
- **WHEN** the read script reports `no copy` for an artboard of a task's `Design` line
- **THEN** the brief gives that artboard its link only, as before
