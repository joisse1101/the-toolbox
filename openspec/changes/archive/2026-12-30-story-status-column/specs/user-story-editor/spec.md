# Spec Delta

## MODIFIED Requirements

### Requirement: Stories tab
The tool SHALL provide two tabs for an open backlog: **Editor**, showing the story list and story form, and **Stories**, showing every story of the backlog in one table. The table SHALL have a row per story with the columns ID, Epic, Feature, Title, Sprint points, Depends On (the IDs, separated by commas) and Status, ordered the same as the grouped story list. Clicking a story's title in the table SHALL select that story and switch to the Editor tab.

#### Scenario: Show all stories
- **WHEN** the user opens the Stories tab on a backlog with 12 stories
- **THEN** the table shows 12 rows with their ID, epic, feature, title, points, dependencies and status, and no Priority column

#### Scenario: Open a story from the table
- **WHEN** the user clicks the title of a story in the table
- **THEN** the Editor tab is shown with that story selected

#### Scenario: Indicators in the table
- **WHEN** a story is missing its Feature
- **THEN** its table row is red and its tooltip names Feature

#### Scenario: Edits show in the table
- **WHEN** the user changes a story's Sprint points in the Editor tab and switches to the Stories tab
- **THEN** the table shows the new points

#### Scenario: Dependencies in the table
- **WHEN** story `IAM-0003` depends on `IAM-0001` and `DD-0002`
- **THEN** its row shows `IAM-0001, DD-0002` in the Depends On column

#### Scenario: Reorder shows in the table
- **WHEN** the user reorders stories in the Editor tab and switches to the Stories tab
- **THEN** the table shows the new order and IDs

#### Scenario: Search a field the table does not show
- **WHEN** one story's acceptance criteria contain "invoice" and the user types "INVOICE" in the search box
- **THEN** the table shows only that story and the count reads "1 of 12 stories"

#### Scenario: Search an unknown column
- **WHEN** the backlog has a column the tool does not know and one story holds "legacy" in it, and the user searches "legacy"
- **THEN** that story is shown

#### Scenario: All words must match
- **WHEN** the user searches "export csv" and a story mentions "export" in its title and "csv" in its notes, while another mentions only "export"
- **THEN** only the first story is shown

#### Scenario: Nothing matches
- **WHEN** the query matches no story
- **THEN** the table is empty and the tab says no story matches the query

#### Scenario: Clear the search
- **WHEN** the user empties the search box
- **THEN** every story is shown again, in the same order as before

#### Scenario: Editor list is not filtered
- **WHEN** the user has a query in the Stories tab and switches to the Editor tab
- **THEN** the story list shows every story

### Requirement: Stories table keeps its columns on a phone
On a narrow screen the Stories table SHALL keep every column and scroll sideways so the Status column stays reachable, and the Editor header controls SHALL wrap onto several lines.

#### Scenario: Phone width
- **WHEN** the Stories tab is open at 390 px wide
- **THEN** all columns are present and the table scrolls sideways to the Status column

## REMOVED Requirements

### Requirement: Design state in the Stories tab
**Reason**: The Status column replaces the Design column.
**Migration**: See "Each story has one status" and "Design statuses come from the design index" in the `story-status` capability.

### Requirement: Design state tooltip
**Reason**: The Status column replaces the Design column.
**Migration**: See "Status tooltip" in the `story-status` capability.

### Requirement: Sort by design state
**Reason**: The Status column replaces the Design column.
**Migration**: See "Sort by status" and "Filter by status" in the `story-status` capability.

### Requirement: Design index read failures
**Reason**: The Status column replaces the Design column.
**Migration**: See "Statuses are read again" and "Design index that cannot be read" in the `story-status` capability.
