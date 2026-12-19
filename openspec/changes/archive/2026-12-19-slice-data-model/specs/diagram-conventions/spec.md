# Spec Delta

## MODIFIED Requirements

### Requirement: Specification content
`UC-<slice>.md` SHALL follow these sections: header table, Description, Preconditions, Main flow, Alternative and exception flows, Postconditions, Acceptance criteria, `## Class diagram`, `## Data model`, `## Sequence diagrams`, then the design sections, Implementation overview and Traceability. `## Class diagram` SHALL hold one `mermaid` block, `## Data model` one block or `None` with its reason, and `## Sequence diagrams` one `### Sequence: <flow>` heading per flow, each with one block.

#### Scenario: Missing criterion
- **WHEN** a story in scope has a criterion with no row in the specification
- **THEN** the check rejects the slice and names the story by Title and the criterion

#### Scenario: Failure path without a branch
- **WHEN** a criterion describes a failure and its flow's sequence diagram has no matching `alt` branch
- **THEN** the check reports the criterion as uncovered

#### Scenario: Flow without a diagram
- **WHEN** an acceptance-criteria row names a flow that has no `### Sequence: <flow>` heading
- **THEN** the check rejects the row and names the flow

#### Scenario: Block under no heading
- **WHEN** a `mermaid` block is not under `## Class diagram`, `## Data model` or a `### Sequence: <flow>` heading
- **THEN** the check rejects the document and names the line of the block

#### Scenario: Heading without a block
- **WHEN** a diagram heading has no `mermaid` block, or more than one
- **THEN** the check rejects the document and names the heading

#### Scenario: Data model heading missing
- **WHEN** a document sent to the writer has no `## Data model` heading
- **THEN** the check rejects the document and names the heading

### Requirement: Mermaid diagram content rules
Class and sequence diagrams SHALL state a stereotype from the conventions in the label of every class and participant, so the layers read without color; an ER diagram's tables carry none. Color SHALL NOT be checked. Every `mermaid` block SHALL be valid Mermaid as Mermaid's own parser judges it, and SHALL be a `classDiagram`, an `erDiagram` under `## Data model`, or a `sequenceDiagram`.

#### Scenario: Undeclared participant
- **WHEN** a sequence message names a participant that is not declared
- **THEN** the check rejects the document and names the participant and its diagram

#### Scenario: Missing stereotype
- **WHEN** a class or participant label states no stereotype, or one that is not in the conventions
- **THEN** the check rejects the document and names the class or participant

#### Scenario: Step in the wrong phase
- **WHEN** a step id starts with a number other than the phase of the `rect` block it is in
- **THEN** the check rejects it and names the step and the phase

#### Scenario: Story ID in a diagram
- **WHEN** a `mermaid` block contains text shaped like a story ID
- **THEN** the check rejects it

#### Scenario: Diagram that does not parse
- **WHEN** a `mermaid` block is not valid Mermaid
- **THEN** the check rejects the document and names the heading above the block and the parser's message with its line

#### Scenario: ER diagram under the wrong heading
- **WHEN** an `erDiagram` block is under `## Class diagram` or a `### Sequence: <flow>` heading, or the block under `## Data model` is not an `erDiagram`
- **THEN** the check rejects the document and names the heading and the type it expects

### Requirement: Slice size limit
A class diagram SHALL hold at most 12 classes and an ER diagram at most 12 tables, stubs included; a slice that needs more SHALL be split by Feature. Both limits are values of the conventions document, not of the checks' code.

#### Scenario: Thirteen classes
- **WHEN** a class diagram declares 13 classes
- **THEN** the check reports it and names the limit

#### Scenario: Thirteen tables
- **WHEN** an ER diagram declares 13 tables
- **THEN** the check reports it and names the table limit

## ADDED Requirements

### Requirement: Every criterion is a row
Every acceptance criterion of every story in scope SHALL appear as one row with a stable name (`AC-<slice>-<name>`), the Given/when/then text, a `Flow` naming one of the flow headings, and its `Steps`. Every failure path in a criterion SHALL appear in its flow's sequence diagram as an `alt` branch.

#### Scenario: Criterion with its row
- **WHEN** a story in scope has three criteria and the table holds a row for each, naming an existing flow
- **THEN** the check accepts the table

### Requirement: Generated story list
The header's story list SHALL be generated from `source.json` and SHALL NOT be written by the model.

#### Scenario: Story list written by the model
- **WHEN** a document is sent with lines between the story-list markers
- **THEN** the writer replaces them with the list it generates from `source.json`

### Requirement: Sequence steps and phases
Sequence steps SHALL carry `phase.step` ids in the message text that increase within a phase and are unique within the diagram. A phase SHALL be a `rect` block whose first line is a `Note over` line reading `Phase <n> - <name>`, and the first number of every step id SHALL be the number of the phase it is in.

#### Scenario: Duplicate step id
- **WHEN** two messages of one sequence diagram carry the step id 1.3
- **THEN** the check rejects the diagram and names the step

### Requirement: Participants declared before use
Every participant of a sequence diagram SHALL be declared before a message names it.

#### Scenario: Declared participant
- **WHEN** every participant is declared with `actor` or `participant` before its first message
- **THEN** the check accepts the diagram

### Requirement: No story ID in a diagram
Diagrams SHALL hold no text shaped like a story ID.

#### Scenario: Story ID in a note
- **WHEN** a class diagram note holds `ABC-0001`
- **THEN** the check rejects the diagram

### Requirement: Data model section
`## Data model` SHALL hold the slice's relational tables as one `erDiagram` block in crow's-foot notation, followed by a constraints table `| Table.column | References | On delete | Index | Source | Steps |`. A slice that keeps no relational tables SHALL write `None` followed by its reason, and holds no block and no table. The section SHALL be the only place in the slice that lists a table's columns.

#### Scenario: Slice with tables
- **WHEN** a slice adds a `sessions` table that refers to `user_accounts`
- **THEN** `## Data model` holds an `erDiagram` with both tables and a constraints row for `sessions.user_account_id`

#### Scenario: Slice with no relational store
- **WHEN** a slice keeps its data in browser local storage
- **THEN** `## Data model` reads `None` with that reason, and the check accepts it

#### Scenario: Constraints table without a diagram
- **WHEN** `## Data model` holds a constraints table but no `erDiagram` block
- **THEN** the check rejects the section

### Requirement: Table and column names
Every table and column name in the ER diagram SHALL be `snake_case`. A table name SHALL be plural: its last word ends in `s`, unless an aggregate note names it with `Tables:` as an irregular plural. Every table SHALL have a primary key column named `id`, except a pure join table, which holds only the two foreign keys it links as its composite key. A foreign key column SHALL be named `<singular_table>_id` after the table it refers to.

#### Scenario: Singular table name
- **WHEN** the ER diagram declares a table `session`
- **THEN** the check rejects it, names the table and says table names are plural

#### Scenario: Irregular plural
- **WHEN** the ER diagram declares `people` and the aggregate note of `Person` reads `Tables: people`
- **THEN** the check accepts the name

#### Scenario: Table without an id
- **WHEN** a table that is not a pure join table has no `id PK` column
- **THEN** the check rejects it and names the table

#### Scenario: Foreign key named after nothing
- **WHEN** a column marked `FK` in `sessions` is named `owner`
- **THEN** the check rejects it and says a foreign key is named `<singular_table>_id`

### Requirement: Nullable columns state a reason
A column in the ER diagram SHALL be `NOT NULL` unless its comment starts with `nullable:` followed by the business reason for an absent value. A column marked `PK` SHALL NOT be nullable.

#### Scenario: Nullable column with a reason
- **WHEN** `orders.shipped_at` carries the comment `nullable: not shipped yet`
- **THEN** the check accepts it, and the build makes the column nullable

#### Scenario: Reason left out
- **WHEN** a column's comment is `nullable:` with nothing after it
- **THEN** the check rejects the column and asks for the reason

### Requirement: Every foreign key has a constraints row
Every column marked `FK` in the ER diagram SHALL have one row in the constraints table that names the table and column it references, an `On delete` of `RESTRICT`, `CASCADE` or `SET NULL`, the name of the index on the column, a `Source` (a design decision id or a data-model rule) and the steps that rely on it. A row SHALL name only a column the ER diagram marks `FK`.

#### Scenario: Foreign key with no row
- **WHEN** `sessions.user_account_id` is marked `FK` and the constraints table has no row for it
- **THEN** the check rejects the section and names the column

#### Scenario: Missing ON DELETE
- **WHEN** a constraints row leaves `On delete` empty or writes a value other than the three allowed
- **THEN** the check rejects the row and lists the allowed values

#### Scenario: Missing index
- **WHEN** a constraints row has an empty `Index` cell
- **THEN** the check rejects the row and says every foreign key is indexed

### Requirement: No direct many-to-many link
The ER diagram SHALL NOT link two tables many-to-many. The link SHALL go through a join table that holds a foreign key to each side.

#### Scenario: Many-to-many link
- **WHEN** the ER diagram links `users }o--o{ roles`
- **THEN** the check rejects the link and says to add a join table such as `user_roles`

### Requirement: Stored entities map to tables
By default, a stored entity of the class diagram SHALL map to the table named after it in `snake_case`, plural (`UserAccount` to `user_accounts`). An aggregate's rule note SHALL name the table of an entity whose plural is irregular as `Tables: <name>`. Every stored entity SHALL have its table in the ER diagram. Every table, except a join table and a stub, SHALL have its entity.

#### Scenario: Entity without a table
- **WHEN** the class diagram has a root entity `Order` and the ER diagram has no `orders` table and no note names one
- **THEN** the check rejects the slice and names the entity and the table it expected

#### Scenario: Override in the note
- **WHEN** the aggregate note of `Person` reads `Tables: people` and the ER diagram has `people`
- **THEN** the check accepts the mapping and the table name

#### Scenario: Table without an entity
- **WHEN** the ER diagram has a table `invoices` that no stored entity maps to and that is not a join table or a stub
- **THEN** the check rejects the slice and names the table

#### Scenario: No relational store
- **WHEN** `## Data model` reads `None`
- **THEN** the mapping check does not run

### Requirement: Stored entities carry no columns
When `## Data model` holds an ER diagram, a stored entity in the class diagram SHALL carry its stereotype and no attribute fields. Its aggregate and rule note stay, and its columns live only in the ER diagram. Methods of non-stored classes are unchanged.

#### Scenario: Entity with fields
- **WHEN** the root entity `Session` in the class diagram lists `+tokenHash string` and the slice has an ER diagram
- **THEN** the check rejects the class and says its columns belong in `## Data model`

### Requirement: Column references resolve
Prose, tasks and table cells SHALL refer to a table as `` `table` `` and to a column as `` `table.column` ``. Every backticked `name.column` whose `name` is a table of the ER diagram, a stub included, SHALL name a column that table declares.

#### Scenario: Unknown column
- **WHEN** a task's `Verify:` line names `` `sessions.last_seen_at` `` and `sessions` declares no such column
- **THEN** the check rejects the reference and names the file, the line and the table

#### Scenario: Not a table
- **WHEN** a line names `` `routes.ts` `` and no table is called `routes`
- **THEN** the check ignores it

### Requirement: Queries match the data model
When `## Data model` holds an ER diagram, a sequence step whose message, after its step id, starts with `SELECT`, `INSERT`, `UPDATE` or `DELETE` in capitals is a query step. In a query step, every table named after `UPDATE`, `DELETE FROM`, `DELETE`, `INSERT INTO`, `FROM` or `JOIN`, each in capitals, SHALL be a table of the ER diagram. Every column named after `SET` SHALL be a column of that table. Other steps are not read.

#### Scenario: Query on an unknown table
- **WHEN** step 1.6 reads `UPDATE session SET last_activity_at = now()` and the ER diagram declares `sessions`
- **THEN** the check rejects the step and names the step, its flow and the table `session`

#### Scenario: Query on an unknown column
- **WHEN** a step reads `UPDATE sessions SET last_seen_at = now()` and `sessions` has no `last_seen_at`
- **THEN** the check rejects the step and names the column

#### Scenario: Prose step with a lowercase keyword
- **WHEN** step 1.1 reads `opens a portal page, or the browser restores one from its back-forward cache`
- **THEN** the check does not read the step, because it does not start with an SQL keyword in capitals

### Requirement: Stub of another slice's table
A slice that uses or extends a table another slice owns SHALL draw that table as a stub: its `id`, the columns this slice adds, and the owner's columns this slice refers to. Every column the slice does not add carries the comment `(see <slice>)`. A stub SHALL NOT be checked for a matching entity. A slice SHALL draw a table in full only in the slice that owns it.

#### Scenario: Column added to another slice's table
- **WHEN** session-management adds `last_activity_at` to `sessions`, which local-login owns, and refers to `sessions.token_hash`
- **THEN** session-management's ER diagram shows `sessions` with `id` and `token_hash` marked `(see local-login)`, and `last_activity_at` with no comment
