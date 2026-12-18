# Spec Delta

## MODIFIED Requirements

### Requirement: Stories tab
The tool SHALL provide two tabs for an open backlog: **Editor**, showing the story list and story form, and **Stories**, showing every story of the backlog in one table. The table SHALL have a row per story with the columns ID, Epic, Feature, Title, Sprint points, Depends On (the IDs, separated by commas) and Design, ordered the same as the grouped story list. Clicking a story's title in the table SHALL select that story and switch to the Editor tab.

#### Scenario: Show all stories
- **WHEN** the user opens the Stories tab on a backlog with 12 stories
- **THEN** the table shows 12 rows with their ID, epic, feature, title, points, dependencies and design state, and no Priority column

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

## ADDED Requirements

### Requirement: Completeness indicator in the Stories table
The Stories table SHALL show the same completeness indicator as the Editor's story list: a red or yellow row, with the reasons in a tooltip, by the rules of "Story completeness indicators".

#### Scenario: Warning in the table
- **WHEN** a story has every required field but no Sprint points
- **THEN** its table row is yellow and its tooltip names Sprint points

#### Scenario: Complete story in the table
- **WHEN** a story has every required field and 5 Sprint points
- **THEN** its table row has no indicator

### Requirement: Stories table is read-only
The Stories tab SHALL NOT allow editing a single story's fields or reordering stories. Switching between the Editor and Stories tabs SHALL NOT change or reload the backlog.

#### Scenario: No editing in the table
- **WHEN** the user clicks a story's Epic, Feature or points cell in the table
- **THEN** no field becomes editable and the backlog is unchanged

#### Scenario: Switching tabs keeps the backlog
- **WHEN** the user switches from the Editor tab to the Stories tab and back
- **THEN** the backlog is not reloaded and no save is made

### Requirement: Search the Stories tab
The Stories tab SHALL have a search box above the table. While it holds text, the table SHALL show only the stories in which every space-separated word of the query appears, ignoring case, in at least one field: every column, including columns the tool does not know, and the text of the User Story, acceptance criteria and clarifications, whether or not that text was understood. Leading, trailing and repeated spaces SHALL be ignored, and an empty query SHALL show every story.

#### Scenario: Extra spaces in the query
- **WHEN** the user searches "  export   csv " and one story holds both words
- **THEN** the table shows that story, as for the query "export csv"

#### Scenario: Search a clarification
- **WHEN** one story's clarifications contain "vendor" and the user searches "vendor"
- **THEN** the table shows only that story

### Requirement: Search result count
While a query is active, the Stories tab SHALL show how many of the backlog's stories match, as "N of M stories". When none match, it SHALL say that no story matches the query instead of "No stories yet".

#### Scenario: Count of matches
- **WHEN** 3 of a backlog's 12 stories match the query
- **THEN** the tab reads "3 of 12 stories"

#### Scenario: Empty backlog without a query
- **WHEN** the backlog has no stories and the search box is empty
- **THEN** the tab says "No stories yet"

### Requirement: Search changes nothing else
The search query SHALL NOT be saved, SHALL NOT change the backlog and SHALL NOT filter the Editor tab's story list. The matching stories SHALL keep the row order they have without a query.

#### Scenario: Query not kept after reload
- **WHEN** the user types a query and reloads the page
- **THEN** the search box is empty and every story is shown

#### Scenario: Query does not change the file
- **WHEN** the user types a query and waits for the autosave
- **THEN** the backlog file is not written

### Requirement: Design state in the Stories tab
The Design column SHALL show each story's design state, read from the backlog's design index (`design-index.csv`) without changing it: Designed when the story has index rows that match its current title and criteria and every criterion has an artboard (an error-state artboard for a failure criterion); Out of date when its title or criteria differ from its rows; Gaps when the rows match but an artboard is missing; blank when it has no rows. Out of date SHALL win over Gaps.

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
- **WHEN** the design index holds no row for a story
- **THEN** its Design cell is empty

#### Scenario: Index file left unchanged
- **WHEN** the Stories tab shows the design states and the user edits a story
- **THEN** `design-index.csv` is not written

### Requirement: Design state tooltip
A Design cell that is not blank SHALL have a tooltip that names the state, the next step and the criteria affected. The next step SHALL be to plan the story for Designed, and to update the design with `jois-story-design` for Out of date and Gaps. For Out of date the tooltip SHALL list the criteria added and removed since the design and say when the title changed; for Gaps it SHALL list the criteria without an artboard or without an error-state artboard.

#### Scenario: Tooltip of a designed story
- **WHEN** the user hovers or focuses a Design cell that reads "Designed"
- **THEN** the tooltip says the design is complete and that the next step is to plan the story

#### Scenario: Tooltip of an out-of-date story
- **WHEN** the user hovers a Design cell that reads "Out of date" for a story with one reworded criterion
- **THEN** the tooltip lists the criterion's old text as removed and its new text as added, and says to update the design with `jois-story-design`

#### Scenario: Tooltip of a story with gaps
- **WHEN** the user hovers a Design cell that reads "Gaps" for a story whose failure criterion has no error-state artboard
- **THEN** the tooltip names that criterion and says to update the design with `jois-story-design`

### Requirement: Sort by design state
Clicking the Design header SHALL sort the table by design state like the other columns: ascending, then descending, then back to backlog order. Ascending order SHALL be Out of date, Gaps, Designed, with blank cells last in either direction and ties kept in backlog order. The Design column SHALL have a fixed width and no drag handle, and SHALL have no filter.

#### Scenario: Sort ascending
- **WHEN** the user clicks the Design header once on a table with stories in every state
- **THEN** the Out of date stories come first, then Gaps, then Designed, then the stories without a design

#### Scenario: Blank cells stay last
- **WHEN** the user clicks the Design header a second time
- **THEN** the order is Designed, Gaps, Out of date, and the stories without a design are still last

### Requirement: Design index read failures
The design states SHALL be read again when the backlog opens and when the browser tab regains focus. A backlog with no design index SHALL show every Design cell blank and no message. A design index that cannot be read or parsed SHALL show one message above the table that names the file and the reason, every Design cell SHALL be blank, and the rest of the tab SHALL work as usual.

#### Scenario: No design index
- **WHEN** the open backlog has no `design-index.csv`
- **THEN** every Design cell is empty and the tab shows no message about the design

#### Scenario: Index that cannot be parsed
- **WHEN** the backlog's `design-index.csv` has a row with Kind `other`
- **THEN** the tab shows a message naming `design-index.csv` and the row at fault, every Design cell is empty, and searching, sorting and bulk edits still work

#### Scenario: Index changed outside the viewer
- **WHEN** `jois-story-design` writes new rows for a story while the viewer is open, and the user returns to the browser tab
- **THEN** the story's Design cell shows its new state
