# Spec Delta

## MODIFIED Requirements

### Requirement: Stale and changed slices
When the skill's slice read script reports a slice stale (a story changed or is missing, or the slice has no `## Data model` section), the skill SHALL say which stories and what differs, or that the slice predates the `## Data model` section, and SHALL redraw only when the user asks. It SHALL NOT overwrite a slice with a different scope.

#### Scenario: Story reworded since the slice was drawn
- **WHEN** a story's text hash differs from the one in `source.json`
- **THEN** the skill reports the story by Title as changed and asks whether to redraw

#### Scenario: Slice from before the data model section
- **WHEN** the read reports a slice stale for the `format` reason
- **THEN** the skill says the slice has no `## Data model` section, that its build stops until it is redrawn, and asks whether to redraw

### Requirement: Plan draws stored data to the data-model rules
When the slice adds or changes stored data, plan SHALL load `jois-data-model-principles` with the Skill tool before the design checkpoint, and draw the slice's relational tables in `## Data model` to its rules: the ER diagram, the constraints table and the entity-to-table mapping. It SHALL show the tables at the checkpoint, and ask which kind of store each new table belongs to when the stories do not say. Tasks SHALL refer to columns as `` `table.column` `` and SHALL NOT restate the columns.

#### Scenario: Slice adds a table
- **WHEN** a slice's stories need a new stored entity
- **THEN** plan SHALL load the skill before the design checkpoint, draw the table in the ER diagram, and give each of its foreign keys a constraints row with its `ON DELETE` behaviour and its index

#### Scenario: Slice stores nothing
- **WHEN** a slice adds or changes no stored data
- **THEN** plan SHALL NOT load the skill and SHALL write `None` with its reason under `## Data model`

#### Scenario: Data kept outside a relational database
- **WHEN** a slice keeps its data in a store that is not relational, such as browser local storage
- **THEN** plan SHALL write `None` under `## Data model` and name that store as the reason

#### Scenario: Implementation overview points to the section
- **WHEN** a slice has an ER diagram
- **THEN** the database step of `## Implementation overview` names the tables of `## Data model` and lists no columns

#### Scenario: Skill not installed
- **WHEN** the Skill tool cannot load `jois-data-model-principles`
- **THEN** plan SHALL say so once, name `Install-Toolkit.ps1 -Skill jois-data-model-principles`, and go on without the rules

## ADDED Requirements

### Requirement: Redraw of a format-stale slice
When the user asks to redraw a slice that is stale only for the `format` reason, plan SHALL start from the existing slice and change only its data-model parts:
- it adds `## Data model`, moving the columns out of the prose and the class diagram's entity fields;
- it points the Implementation overview to the section;
- it rewrites task text that restates columns.

It SHALL ask at the design checkpoint each point the old slice never decided, and SHALL NOT fill one with a default.

#### Scenario: Undecided foreign key behaviour
- **WHEN** the old slice names a foreign key `user_account_id referencing user_account` with no `ON DELETE`
- **THEN** plan asks at the checkpoint which `ON DELETE` behaviour applies, and records the answer as a `user-confirmed` design decision that the constraints row cites

#### Scenario: Names that break the rules
- **WHEN** the old slice names tables in the singular
- **THEN** plan shows the plural names it would use and asks before drawing them, because built code may already use the old names

#### Scenario: Ticks kept
- **WHEN** the redraw leaves every acceptance criterion's text unchanged
- **THEN** every task that was ticked stays ticked after the write

#### Scenario: Slice already built
- **WHEN** the current folder holds the code of the slice's tables
- **THEN** plan draws the ER diagram from the schema it reads in repo mode, and a change the user accepts at the checkpoint becomes a task for a follow-up migration
