# Spec Delta

## ADDED Requirements

### Requirement: A story can be marked as needing no design
Each story SHALL be marked or not marked as needing no design. The mark SHALL be stored in an optional `No design` column of the backlog CSV as `Yes` (marked) or empty, and any other value SHALL be read as not marked. A file without the column SHALL load, and the column SHALL be added when the file is saved. A save SHALL write `Yes` only for a marked story, and the mark SHALL be kept when a story is frozen.

#### Scenario: Mark saved and reloaded
- **WHEN** a marked story is saved and the file is reloaded
- **THEN** the row has `Yes` in `No design` and the story is still marked

#### Scenario: Older file
- **WHEN** a backlog file with no `No design` column is opened and saved
- **THEN** no story is marked and the saved file has the column, empty for every story

#### Scenario: Other columns survive
- **WHEN** a file with a `No design` column and an unknown `Jira Key` column is edited and saved
- **THEN** both columns keep their values

### Requirement: No design needed checkbox in the Editor
The Editor story header SHALL show a "No design needed" checkbox in the story's ID line, with a tooltip, off by default. Ticking it SHALL mark the story and unticking SHALL clear the mark, and the choice SHALL be saved with the story. On a frozen story the checkbox SHALL be disabled and SHALL show the saved value. The Proposed tab SHALL NOT show it.

#### Scenario: Tick and reload
- **WHEN** the user ticks the checkbox on a story and the story is saved and the page reloaded
- **THEN** the story is still marked and the checkbox is ticked

#### Scenario: Untick
- **WHEN** the user unticks the checkbox of a marked story
- **THEN** the mark is cleared

#### Scenario: Frozen story
- **WHEN** the user opens a frozen story that is marked
- **THEN** the checkbox is disabled and ticked

### Requirement: Stories table keeps its columns on a phone
On a narrow screen the Stories table SHALL keep every column and scroll sideways so the Design column stays reachable, and the Editor header controls SHALL wrap onto several lines.

#### Scenario: Phone width
- **WHEN** the Stories tab is open at 390 px wide
- **THEN** all columns are present and the table scrolls sideways to the Design column

## MODIFIED Requirements

### Requirement: Design state in the Stories tab
The Design column SHALL show each story's design state, read from the backlog's design index (`design-index.csv`) without changing it: Designed when the story has index rows that match its current title and criteria and every criterion has an artboard (an error-state artboard for a failure criterion); Out of date when its title or criteria differ from its rows; Gaps when the rows match but an artboard is missing; blank when it has no rows. Out of date SHALL win over Gaps. A story marked as needing no design SHALL show Not needed, whatever the index holds for it.

#### Scenario: Designed story
- **WHEN** a story has index rows for each of its criteria, its title and criteria match those rows, and every row names an artboard
- **THEN** its Design cell reads "Designed"

#### Scenario: Story changed after design
- **WHEN** the user rewords one acceptance criterion of a designed story in the Editor tab and switches to the Stories tab
- **THEN** its Design cell reads "Out of date"

#### Scenario: Story retitled after design
- **WHEN** a designed story's title differs from the title its index rows hold
- **THEN** its Design cell reads "Out of date"

#### Scenario: Criterion without an artboard
- **WHEN** a story's index rows match its criteria and one row has an empty Artboards cell
- **THEN** its Design cell reads "Gaps"

#### Scenario: Failure criterion without an error screen
- **WHEN** a story's index rows match its criteria and its failure criterion names no artboard whose name holds `error`
- **THEN** its Design cell reads "Gaps"

#### Scenario: Out of date wins over gaps
- **WHEN** a story's criteria changed after design and one of its rows has no artboard
- **THEN** its Design cell reads "Out of date"

#### Scenario: Story without a design
- **WHEN** the design index holds no row for a story and the story is not marked
- **THEN** its Design cell is empty

#### Scenario: Marked story with no rows
- **WHEN** a story is marked as needing no design and the index holds no row for it
- **THEN** its Design cell reads "Not needed"

#### Scenario: Mark wins over design rows
- **WHEN** a marked story also has index rows that would read Designed or Out of date
- **THEN** its Design cell reads "Not needed"

#### Scenario: Index file left unchanged
- **WHEN** the Stories tab shows the design states and the user edits a story
- **THEN** `design-index.csv` is not written

### Requirement: Design state tooltip
A Design cell that is not blank SHALL have a tooltip that names the state, the next step and the criteria affected. The next step SHALL be to plan the story for Designed and for Not needed, and to update the design with `jois-story-design` for Out of date and Gaps. For Out of date the tooltip SHALL list the criteria added and removed since the design and say when the title changed; for Gaps it SHALL list the criteria without an artboard or without an error-state artboard; for Not needed it SHALL say the story needs no design and end with "Next: plan the story with jois-story-plan."

#### Scenario: Tooltip of a designed story
- **WHEN** the user hovers or focuses a Design cell that reads "Designed"
- **THEN** the tooltip says the design is complete and that the next step is to plan the story

#### Scenario: Tooltip of an out-of-date story
- **WHEN** the user hovers a Design cell that reads "Out of date" for a story with one reworded criterion
- **THEN** the tooltip lists the criterion's old text as removed and its new text as added, and says to update the design with `jois-story-design`

#### Scenario: Tooltip of a story with gaps
- **WHEN** the user hovers a Design cell that reads "Gaps" for a story whose failure criterion has no error-state artboard
- **THEN** the tooltip names that criterion and says to update the design with `jois-story-design`

#### Scenario: Tooltip of a marked story
- **WHEN** the user hovers or focuses a Design cell that reads "Not needed"
- **THEN** the tooltip says the story needs no design and ends with "Next: plan the story with jois-story-plan."

### Requirement: Sort by design state
Clicking the Design header SHALL sort the table by design state like the other columns: ascending, then descending, then back to backlog order. Ascending order SHALL be Out of date, Gaps, Designed, Not needed, with blank cells last in either direction and ties kept in backlog order. The Design column SHALL have a fixed width and no drag handle, and SHALL have no filter.

#### Scenario: Sort ascending
- **WHEN** the user clicks the Design header once on a table with stories in every state
- **THEN** the Out of date stories come first, then Gaps, then Designed, then Not needed, then the stories without a design

#### Scenario: Blank cells stay last
- **WHEN** the user clicks the Design header a second time
- **THEN** the order is Not needed, Designed, Gaps, Out of date, and the stories without a design are still last

### Requirement: Design index read failures
The design states SHALL be read again when the backlog opens and when the browser tab regains focus. A backlog with no design index SHALL show every Design cell blank and no message. A design index that cannot be read or parsed SHALL show one message above the table that names the file and the reason, every Design cell SHALL be blank except that a marked story SHALL still read Not needed, and the rest of the tab SHALL work as usual.

#### Scenario: No design index
- **WHEN** the open backlog has no `design-index.csv`
- **THEN** every Design cell of an unmarked story is empty and the tab shows no message about the design

#### Scenario: Index that cannot be parsed
- **WHEN** the backlog's `design-index.csv` has a row with Kind `other`
- **THEN** the tab shows a message naming `design-index.csv` and the row at fault, every Design cell is empty, and searching, sorting and bulk edits still work

#### Scenario: Marked story with an unreadable index
- **WHEN** the design index cannot be parsed and a story is marked as needing no design
- **THEN** that story's Design cell still reads "Not needed"

#### Scenario: Index changed outside the viewer
- **WHEN** `jois-story-design` writes new rows for a story while the viewer is open, and the user returns to the browser tab
- **THEN** the story's Design cell shows its new state
