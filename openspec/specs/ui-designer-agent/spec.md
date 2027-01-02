# ui-designer-agent Specification

## Purpose
The `ui-designer` agent draws and changes artboards on a pages canvas for the shared design loop, so that the main session never has to read the canvas itself.

## Requirements

### Requirement: The toolkit ships the ui-designer agent
The toolkit SHALL include an agent `ui-designer`, the single file `toolkit/agents/ui-designer.md`, on the model that `toolkit/benchmark/model-choices.md` names for it, which SHALL start as `sonnet`. Its tools SHALL be `Read`, `Grep`, `Glob`, `Bash` and the FigCraft tools, and its frontmatter SHALL list `jois-design-ui-principles` under `skills:`.

#### Scenario: Agent file and record agree
- **WHEN** `check_toolkit.py` runs
- **THEN** it passes, and `model-choices.md` holds a `ui-designer` row of kind `agent` naming `sonnet` with "baseline, not yet measured" as its evidence

### Requirement: The agent is guarded against git, GitHub and forced deletes
The agent SHALL carry a frontmatter `PreToolUse` hook on `Bash` that refuses `git commit`, `git push`, any `gh` call and a recursive, forced `rm`, with a message telling the agent to report back instead.

#### Scenario: Agent tries to push
- **WHEN** the agent runs `git push`
- **THEN** the hook refuses it and the message says the main session handles it

### Requirement: The agent works only from its brief
The agent SHALL work only from the brief the main session sends. The brief SHALL carry the request or the stories with their criteria, the path of the FigCraft file (or that a new one is to be created), whether it holds the design system, the viewports, and in a review round the findings to apply and the artboards pending deletion. The agent SHALL NOT ask the user anything.

#### Scenario: A first brief
- **WHEN** the agent gets a brief with a FigCraft file that holds a design system
- **THEN** it reads the design system and the pages of the run before drawing, and reads nothing the brief does not name besides the repo's own tokens

### Requirement: The agent draws from the design system
The agent SHALL use only the variables and components of the design system in the file, and SHALL place a component as an instance and bind a colour or size to its variable. When a screen needs one the design system lacks, it SHALL draw a proposed one and name it in its summary as a proposal outside the design system, with the artboards that use it. With no design system it SHALL use the repo's tokens, then defaults, and say which.

#### Scenario: Missing component
- **WHEN** a screen needs a badge the design system does not have
- **THEN** the agent draws one and its summary lists it as a proposal with the artboards using it

#### Scenario: Existing component
- **WHEN** a screen needs a button that the design system has
- **THEN** the screen holds an instance of that component and not a copy of its layers

### Requirement: The agent follows the canvas conventions
The agent SHALL keep `Main` as the cover page that lists each flow and links each artboard, one canvas page per flow, and SHALL name page artboards `<flow>-<screen>-<state>-<viewport>` and interaction artboards `<flow>-<interaction>-interaction`, as the shared canvas conventions say. It SHALL edit an existing artboard under its file name and SHALL hold every deletion as pending.

#### Scenario: Removing a screen
- **WHEN** a redesign no longer needs `signup-intro-default-mobile`
- **THEN** the agent leaves it on the canvas and lists it as pending deletion in its summary

### Requirement: The agent returns a summary and no artboard content
The agent's reply SHALL be a summary: the file's path and its fingerprint before the agent's first save and after its last, then each artboard added, changed, fixed or pending deletion with its name, canvas page and a one-line change, and the proposals outside the design system. It SHALL NOT include an artboard's layers or code.

#### Scenario: Summary after a draw
- **WHEN** the agent finishes a draw
- **THEN** its reply lists each touched artboard by name, page and change, and holds no layer data

### Requirement: The agent can be resumed for later rounds
The loop SHALL resume the same `ui-designer` agent for each review round and for the deletions, so the agent reads the canvas once per run. When the agent can no longer be resumed, the loop SHALL start a new one with the full brief and the findings, and SHALL say so in the report.

#### Scenario: Round two
- **WHEN** round 1's findings are ready
- **THEN** the main session sends them to the agent that drew the artboards, and that agent applies them

### Requirement: The agent writes no file of the project
The agent SHALL NOT create, edit or delete a file of the project other than the FigCraft file its brief names. Every other file it makes SHALL go under `.scratch/`.

#### Scenario: After a run
- **WHEN** the agent finishes
- **THEN** `git status` shows no new or changed file outside `.scratch/` other than the FigCraft file
