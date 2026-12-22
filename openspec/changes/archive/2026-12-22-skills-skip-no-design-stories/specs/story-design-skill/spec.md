# Spec Delta

## ADDED Requirements

### Requirement: Design skips a story marked as needing no design
The skill SHALL leave out of the design every story in scope whose `No design` column holds `Yes`, and SHALL add nothing for it to the story index. It SHALL list each one by Title in its reply and SHALL name unticking "No design needed" in the portal's Editor as the way to design it. The skill SHALL offer no option that overrides the mark.

#### Scenario: One of three stories is marked
- **WHEN** one of three stories in scope is marked as needing no design
- **THEN** the skill designs the other two, lists the marked story by Title with the unticking step, and adds nothing for it to the story index

#### Scenario: Only marked stories remain
- **WHEN** every story in scope is marked
- **THEN** the skill publishes nothing and says that the stories are marked

### Requirement: The checker ignores a story marked as needing no design
The checker SHALL NOT report a story marked as needing no design as changed or new, SHALL NOT count its rows as coverage gaps, and SHALL list it by ID and Title in a `skipped` line and in the `skipped` key of its JSON output. A row whose story ID is not in the backlog SHALL still be reported as missing.

#### Scenario: Marked story with no rows
- **WHEN** a marked story is in a designed scope and has no rows
- **THEN** the checker reports it as skipped and not as new

#### Scenario: Marked story with reworded criteria
- **WHEN** a marked story has rows and a criterion was reworded since
- **THEN** the checker reports it as skipped and not as changed

#### Scenario: Marked story with a criterion that has no artboard
- **WHEN** a marked story has a row with no artboard
- **THEN** the checker reports no coverage gap for it

#### Scenario: Rows of a deleted story
- **WHEN** rows hold an ID that is not in the backlog
- **THEN** the checker reports it as missing whether or not other stories are marked
