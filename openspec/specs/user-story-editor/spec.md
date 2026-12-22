## Purpose

Lets a team lead write and maintain user stories in a browser form, with each backlog stored as a CSV file in the `backlogs` folder that can also be opened directly in Excel.

## Requirements

### Requirement: Backlog file dropdown
The tool SHALL show a dropdown of the CSV files in `backlogs/` and load the chosen file's stories into the editor. It SHALL re-read the file from disk each time it is selected and when the browser tab regains focus.

#### Scenario: Files listed on load
- **WHEN** the tool opens and `backlogs/` contains `a.csv` and `b.csv`
- **THEN** the dropdown lists both and one is selected and loaded

#### Scenario: No files yet
- **WHEN** `backlogs/` contains no CSV files
- **THEN** the dropdown is empty and the editor prompts the user to create a new backlog

#### Scenario: File changed outside the tool
- **WHEN** the file is edited in Excel and saved, then the user returns to the tab
- **THEN** the tool reloads the file and shows the edited content

### Requirement: Story fields
For each story the tool SHALL provide: Epic, Feature and Title as short text fields, where Title is the title of the user story; an "As" text field (the role, written with its article, for example "a team lead"), and "I want" and "So that" text fields; and Sprint points as a row of one-click buttons (see "Sprint points selector"). The tool SHALL also provide an optional multi-line free-text Notes field, stored as-is and not parsed. The tool SHALL NOT provide a Priority field.

#### Scenario: Notes field
- **WHEN** the user types several lines into Notes
- **THEN** the field accepts the line breaks and the text is saved unchanged in the `Notes` cell, and an empty Notes field saves as an empty cell

#### Scenario: Priority is optional
- **WHEN** a new story is created
- **THEN** the form shows no Priority control and the story can be saved without one

#### Scenario: Priority value not in the list
- **WHEN** a loaded file has a Priority column holding a value such as `Urgent`
- **THEN** the value is shown nowhere and is not written back when the file is saved

#### Scenario: Hierarchy fields
- **WHEN** the user opens a story
- **THEN** the form shows Epic, Feature and Title, and no Capability field

### Requirement: Sprint points selector
Sprint points SHALL be chosen with a row of buttons, one per Fibonacci value: 1, 2, 3, 5, 8, 13, 21, 34 and 55. There SHALL be no free-text or number input for Sprint points. Clicking a button SHALL select that value; clicking the selected button again SHALL clear it. At most one value SHALL be selected, and the value SHALL be stored in the `Sprint points` cell as the plain number.

Values above 13 (21, 34 and 55) SHALL be visually marked as "consider splitting". When a story's points are above 13, the tool SHALL highlight that story both in the story list and on its form, with a message suggesting it be split, so it is noticeable at a glance. The highlight SHALL be advisory only and SHALL NOT block saving.

#### Scenario: Select points
- **WHEN** the user clicks the 5 button
- **THEN** 5 is shown as selected, the `Sprint points` cell becomes `5`, and clicking 8 moves the selection to 8

#### Scenario: Clear points
- **WHEN** the selected button is clicked again
- **THEN** no value is selected and the `Sprint points` cell is empty

#### Scenario: Large story highlighted
- **WHEN** the user selects 21
- **THEN** the story is highlighted in the story list and on the form with a "consider splitting" message

#### Scenario: Highlight removed
- **WHEN** the user changes the points from 21 to 8
- **THEN** the highlight and message disappear

#### Scenario: 13 is not flagged
- **WHEN** the user selects 13
- **THEN** no split highlight is shown

#### Scenario: Loaded value off the scale
- **WHEN** a loaded file has Sprint points such as `4`, which has no button
- **THEN** no button is shown as selected and no warning or hint is shown, the original value is written back unchanged unless the user clicks a button, and a value above 13 (such as `100`) is still highlighted for splitting

### Requirement: Sprint points estimation guideline
The tool SHALL show an info control next to the Sprint points field that reveals a shared estimation guideline. The guideline SHALL describe the Fibonacci scale (1, 2, 3, 5, 8, 13, and the split-warning values 21, 34, 55) and how to choose a value using complexity, effort, uncertainty/risk and reference stories, and SHALL state that a story estimated above 13 should be split. The guideline text SHALL come from an editable file in the repository, so changes to it appear in the tool without code changes. The control SHALL show the guideline on hover or keyboard focus and keep it open when clicked.

#### Scenario: Guideline on hover
- **WHEN** the user hovers or focuses the info control beside Sprint points
- **THEN** the guideline text is shown

#### Scenario: Guideline pinned
- **WHEN** the user clicks the info control
- **THEN** the guideline stays open until clicked again or dismissed

#### Scenario: Guideline file edited
- **WHEN** the guideline file is edited and the page is reloaded
- **THEN** the updated text is shown

#### Scenario: Guideline file missing
- **WHEN** the guideline file cannot be loaded
- **THEN** the info control shows a short message that the guideline is unavailable and the rest of the form still works

### Requirement: Multiple acceptance criteria
Each story SHALL support one or more acceptance criteria, each made of "Given", "When" and "Then" text fields. The user SHALL be able to add criteria and remove criteria, but SHALL NOT be able to remove the last remaining one: its remove control SHALL be disabled. A new story SHALL start with one empty criterion. A story loaded with an empty User Acceptance Criteria cell SHALL show one empty criterion, without that alone causing the file to be saved. A story whose cell was kept as raw text because it did not parse SHALL be left as it is until the user edits its criteria. Pressing Enter in the Then field of a criterion SHALL add a new empty criterion after the last one and move focus to the When field of the new criterion.

#### Scenario: Add criterion
- **WHEN** the user clicks "Add criterion"
- **THEN** a new empty Given/When/Then group appears

#### Scenario: Remove criterion
- **WHEN** the user removes the second of three criteria
- **THEN** the remaining two are renumbered 1 and 2

#### Scenario: Last criterion cannot be removed
- **WHEN** a story has exactly one criterion
- **THEN** its remove control is disabled

#### Scenario: New story has a criterion
- **WHEN** a story is added
- **THEN** it shows one empty criterion group

#### Scenario: Loaded story without criteria
- **WHEN** a loaded story has an empty User Acceptance Criteria cell
- **THEN** one empty criterion group is shown and the file is not rewritten until the user changes something

#### Scenario: Enter in Then adds a criterion
- **WHEN** the user presses Enter in the Then field of a criterion
- **THEN** a new empty criterion is added and its When field has focus

### Requirement: Multiple stories per backlog
A backlog file SHALL hold many stories, one per CSV row. The tool SHALL let the user add a story, switch between stories, and delete the selected story. The story list SHALL offer Add only; the delete control for the selected story SHALL be a **Delete story** button in the story form's header row, directly after **Move to Proposed**, and SHALL appear only in the Editor tab's form. Deleting several stories at once is covered by "Delete selected stories". A new story SHALL be appended to the end of the backlog. Deleting a story SHALL remove its ID from the `Depends On` of every other story and renumber the rest of its Epic as described in "Story IDs follow position". In the story list each story SHALL be labelled with its Title, and a story with a blank Title SHALL show "New story". Hovering a story in the list SHALL show a tooltip with the composed user story, followed by any completeness or warning reasons.

#### Scenario: Add story
- **WHEN** the user adds a story
- **THEN** a blank story is appended to the backlog and selected

#### Scenario: Delete removes references
- **WHEN** story `IAM-0001` is deleted and `IAM-0003` depended on it
- **THEN** `IAM-0003` no longer lists `IAM-0001` in its dependencies

#### Scenario: Delete story button beside Move to Proposed
- **WHEN** a story is open in the Editor tab
- **THEN** the form header row shows Delete story right after Move to Proposed, and the story list has no delete button

#### Scenario: Delete story asks first
- **WHEN** the user clicks Delete story and cancels the confirmation
- **THEN** the story is kept

#### Scenario: List label
- **WHEN** a story has Feature "Authentication" and Title "Local Login"
- **THEN** its list row reads "Local Login"

#### Scenario: List label with one part
- **WHEN** a story has a Feature "Authentication" but a blank Title
- **THEN** its list row reads "New story"

#### Scenario: Tooltip
- **WHEN** the user hovers a story that is missing its Epic
- **THEN** the tooltip shows the user story text and a line saying Epic is missing

### Requirement: Parsing story and criteria text
When loading a file, the tool SHALL split the `User Story` cell into As / I want / So that using the literal keywords `As`, `I want` and `so that` (case-insensitive, first occurrence of each, in that order), and SHALL split the `User Acceptance Criteria` cell into criteria by line, each into Given / When / Then using the keywords `Given`, `when` and `then` (case-insensitive, first occurrence of each, in that order). The comma immediately before a keyword SHALL be treated as a separator and removed from the preceding field, and a missing comma SHALL be tolerated. The leading `AC<n>:` label SHALL be ignored and criteria renumbered from their position.

#### Scenario: Comma-separated syntax
- **WHEN** a cell reads `As a team lead, I want to export, so that I can share`
- **THEN** the fields load as `a team lead`, `to export` and `I can share`, with no trailing commas

#### Scenario: Missing commas tolerated
- **WHEN** a cell reads `As a team lead I want to export so that I can share`
- **THEN** it loads the same fields, and the next save rewrites it with commas

#### Scenario: Cell edited in Excel
- **WHEN** the `User Acceptance Criteria` cell is edited in Excel and still follows the syntax
- **THEN** the tool loads each line into its own Given/When/Then group

#### Scenario: Text that does not match the syntax
- **WHEN** a `User Story` or criterion line does not contain its keywords in order
- **THEN** the tool shows a warning for that story, leaves the original cell text untouched on disk, and only replaces it if the user edits that group's fields

#### Scenario: Story sentence with "an"
- **WHEN** a cell reads `As an approver, I want to sign off, so that releases are controlled`
- **THEN** the fields load as `an approver`, `to sign off` and `releases are controlled`, the story is not reported as free text, and saving writes the same sentence

### Requirement: Live preview of story and criteria
Beneath the user story fields and beneath the acceptance criteria group, the tool SHALL show a read-only preview of the exact text that will be written to the corresponding CSV cell, updating as the user types.

#### Scenario: Story preview
- **WHEN** the user types into As, I want or So that
- **THEN** the preview shows `As …, I want …, so that …` with the entered text

#### Scenario: Criteria preview
- **WHEN** the user has two criteria
- **THEN** the preview shows two lines, `AC1: Given …, when …, then …` and `AC2: …`

### Requirement: Unknown columns are preserved
When a loaded CSV contains columns the tool does not recognise, the tool SHALL keep those columns and each row's values for them, and write them back unchanged when saving. Columns the tool recognises SHALL be matched by header name, not position.

#### Scenario: Extra column survives save
- **WHEN** a file with an extra `Jira Key` column is loaded, a story is edited and the file is saved
- **THEN** the saved file still contains the `Jira Key` column with its original values

#### Scenario: Reordered columns
- **WHEN** a file has the recognised columns in a different order
- **THEN** values load into the correct fields

### Requirement: Create a new backlog
The tool SHALL provide one "New" action in the file bar, and no other control that creates a backlog. It SHALL immediately create a backlog named `new-backlog` (numbered if taken) with all its starting files empty, as the `backlog-folder-layout` capability describes, select it in the dropdown, open it with one blank story, and focus its name for renaming. It SHALL NOT build the backlog from the one that is open or from any other.

#### Scenario: First new backlog
- **WHEN** the user clicks New and `new-backlog` does not exist
- **THEN** `new-backlog` is created with its starting files, selected, shown with one blank story, and its name is editable

#### Scenario: Name taken
- **WHEN** the user clicks New and `new-backlog` exists
- **THEN** `new-backlog-2` is created and selected, and `new-backlog` is unchanged

#### Scenario: Another backlog is open
- **WHEN** the user clicks New while a backlog with stories, terms and proposals is open
- **THEN** the new backlog has none of them

#### Scenario: One New button
- **WHEN** the file bar is shown
- **THEN** it holds a single New button for backlogs

### Requirement: Rename a backlog
The tool SHALL let the user rename the selected backlog file. The dropdown SHALL update and the same backlog SHALL stay selected.

#### Scenario: Successful rename
- **WHEN** the user renames the file to `sprint-12`
- **THEN** the file on disk is `sprint-12.csv` and the dropdown shows it selected

#### Scenario: Rename rejected
- **WHEN** the rename fails (name taken or invalid)
- **THEN** the tool shows the reason and keeps the old name

### Requirement: Open folder
The tool SHALL provide an action that opens the `backlogs` folder in File Explorer.

#### Scenario: Open folder
- **WHEN** the user clicks "Open folder"
- **THEN** File Explorer opens at `backlogs/`

### Requirement: Auto-save
The tool SHALL save the current backlog to its CSV file automatically shortly after the user stops editing, with no Save button. It SHALL show a visible save status (saved, saving, or failed).

#### Scenario: Edit is saved
- **WHEN** the user edits a field and pauses
- **THEN** the CSV on disk reflects the edit and the status shows saved

#### Scenario: Save fails because file is locked
- **WHEN** a save fails because the file is open in another program
- **THEN** the status shows a failure message naming the cause, the unsaved edits remain in the form, and the tool retries until it succeeds

#### Scenario: Unsaved changes on close
- **WHEN** the user tries to close the tab while a save is pending or failed
- **THEN** the browser warns that changes are unsaved

### Requirement: Keyboard shortcuts
The tool SHALL provide these keyboard shortcuts, active anywhere on the page including while a text field has focus: Alt+N adds a story, Alt+Shift+N creates a new backlog, Alt+D deletes the selected story, Ctrl+Up selects the previous story and Ctrl+Down selects the next story. Previous and next SHALL follow the order the stories are shown in the grouped story list, not the order of rows in the file. Each shortcut SHALL do exactly what the matching button or click does today, including the delete confirmation. A shortcut that has nothing to act on (no story selected, no backlog loaded, already at the first or last story) SHALL do nothing. The story shortcuts (add, delete, previous and next) SHALL act only while the Editor tab is shown and do nothing on the Stories tab; Alt+Shift+N works on either tab. The tool SHALL prevent the browser's default action for a shortcut it handles.

#### Scenario: Add story by keyboard
- **WHEN** a backlog is open and the user presses Alt+N
- **THEN** a blank story is appended, selected, and the Epic field has focus

#### Scenario: New backlog by keyboard
- **WHEN** the user presses Alt+Shift+N
- **THEN** a new backlog is created exactly as when clicking "New"

#### Scenario: Delete by keyboard
- **WHEN** a story is selected and the user presses Alt+D and confirms
- **THEN** the story is deleted and a neighbouring story is selected

#### Scenario: Move between stories
- **WHEN** the second of three stories is selected and the user presses Ctrl+Down
- **THEN** the third story is selected and its form is shown, and the focused form field keeps focus

#### Scenario: Move follows the grouped order
- **WHEN** the file has stories A (Billing), B (Onboarding), C (Billing) and A is selected, so the list shows A, C, B
- **THEN** pressing Ctrl+Down selects C, not B

#### Scenario: Story shortcuts on the Stories tab
- **WHEN** the Stories tab is shown and the user presses Alt+N, Alt+D, Ctrl+Up or Ctrl+Down
- **THEN** nothing happens

#### Scenario: Edge of the list
- **WHEN** the first story is selected and the user presses Ctrl+Up
- **THEN** the selection does not change

### Requirement: Shortcuts helper
The page header SHALL contain a "Shortcuts" control that shows a popover listing every keyboard shortcut and what it does. The popover SHALL open on hover and on keyboard focus, stay open when the control is clicked, and close on Escape or a click elsewhere. On Mac the Alt key SHALL be labelled Option.

#### Scenario: Open helper
- **WHEN** the user hovers over or focuses the "Shortcuts" control
- **THEN** a popover lists Alt+N, Alt+Shift+N, Alt+D, Ctrl+Up and Ctrl+Down with their actions

#### Scenario: Close helper
- **WHEN** the popover has been pinned open by a click and the user presses Escape
- **THEN** the popover closes

### Requirement: Epic and Feature suggestions
The Epic and Feature fields SHALL suggest values already used by stories in the currently open backlog, while still accepting any typed value. Epic SHALL suggest every distinct Epic. Feature SHALL suggest the distinct Features of stories with the same Epic as the selected story. Title SHALL NOT offer suggestions. Blank values SHALL NOT be suggested.

#### Scenario: Epic suggestions
- **WHEN** the backlog has stories in epics "Billing" and "Onboarding" and the user focuses Epic on another story
- **THEN** "Billing" and "Onboarding" are offered

#### Scenario: Capability narrowed by epic
- **WHEN** the selected story has Epic "Billing" and "Billing" stories use features "Invoices" and "Payments" while "Onboarding" uses "Signup"
- **THEN** Feature offers "Invoices" and "Payments" but not "Signup"

#### Scenario: New value
- **WHEN** the user types an Epic that no story uses
- **THEN** it is accepted and becomes a suggestion for other stories

#### Scenario: No title suggestions
- **WHEN** the user focuses Title on a story
- **THEN** no suggestions are offered

### Requirement: Story completeness indicators
The tool SHALL classify each story. A story is **incomplete** (red) when any of Epic, Feature, Title, As a, I want or So that is blank, or when it has no acceptance criterion, or when any of its criteria has a blank Given, When or Then. A story whose User Story or User Acceptance Criteria cell could not be parsed and is kept as raw text counts that cell as present. A story gets a **warning** (yellow) when Sprint points is missing or Sprint points is above 13. The indicator SHALL show on the story's row in the story list and on its form, SHALL list the reasons, and SHALL be advisory only and SHALL NOT block saving. When a story is both incomplete and has warnings, the row SHALL use the red style; the form SHALL show the red message first and the yellow message after it.

#### Scenario: Missing capability
- **WHEN** a story has a blank Feature
- **THEN** its list row is red and its form shows a red message naming Feature

#### Scenario: Missing title
- **WHEN** a story has a blank Title
- **THEN** its list row is red and its form shows a red message naming Title

#### Scenario: Half-filled criterion
- **WHEN** a story's only criterion has Given and When filled but Then blank
- **THEN** the story is red with Acceptance criteria named as the reason

#### Scenario: Missing estimate only
- **WHEN** a story has every required field but no Sprint points
- **THEN** its row is yellow and the form lists Sprint points as missing

#### Scenario: Red wins
- **WHEN** a story has a blank Epic and also 21 Sprint points
- **THEN** its row is red, and the form shows the red message followed by the "consider splitting" message

#### Scenario: Complete story
- **WHEN** all required fields and Sprint points are filled and points are 13 or less
- **THEN** the row and the form have no indicator

### Requirement: Full-width generator layout
The backlog portal page SHALL use the full width of the browser window, with only a small side margin, instead of a narrow centred column. The story list SHALL have a narrow width, 260px unless the user has resized it (see "Resizable list panel"), and the story form SHALL take the remaining width. The layout SHALL remain usable on narrow windows.

#### Scenario: Wide window
- **WHEN** the window is 1920px wide and the user has not resized the list
- **THEN** the story form spans the window except for the 260px story list and a small margin on each side

### Requirement: Story list grouped by epic
The story list SHALL group stories under a subheader per Epic, with each group's stories listed beneath its subheader. Groups SHALL appear in the order their epic first occurs in the backlog, and stories within a group SHALL keep their backlog order. Stories with a blank Epic SHALL be grouped under a subheader reading "(No epic)". The list SHALL use a smaller font than the rest of the page so more rows fit. The list SHALL NOT scroll sideways: a story title too long for the panel SHALL be cut off with an ellipsis, and the full text SHALL remain available in the row's tooltip. Each story SHALL show its ID in its row. Grouping itself SHALL be display only: apart from the reordering described in "Reorder stories by drag and drop", it SHALL NOT change the order of rows in the saved file.

#### Scenario: Stories under their epic
- **WHEN** the backlog has stories in epics "Billing" and "Onboarding", interleaved in the file
- **THEN** the list shows a "Billing" subheader followed by its stories, then an "Onboarding" subheader followed by its stories

#### Scenario: No epic
- **WHEN** a story has a blank Epic
- **THEN** it is listed under a "(No epic)" subheader

#### Scenario: Epic edited
- **WHEN** the user changes the selected story's Epic from "Billing" to "Onboarding" and leaves the field
- **THEN** the story appears at the bottom of the "Onboarding" group and remains selected

#### Scenario: Long title
- **WHEN** a story's label is wider than the list panel
- **THEN** the title is cut with an ellipsis, the list has no horizontal scrollbar, and hovering the row still shows the full tooltip

#### Scenario: ID in the row
- **WHEN** a story has the ID `IAM-0002`
- **THEN** its row shows `IAM-0002`

#### Scenario: File order unchanged
- **WHEN** the list is grouped differently from the file order, no story is reordered or moved, and the backlog is saved
- **THEN** the CSV rows are written in their original order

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

### Requirement: Multi-select in the Stories tab
Each table row SHALL have a checkbox, and the header SHALL have a select-all checkbox that selects or clears every row shown. The checkbox of a frozen story SHALL be disabled, and select-all and shift-click SHALL skip frozen stories, so a frozen story is never selected. A story that becomes frozen while selected, for example after a refresh, SHALL drop out of the selection. Shift-clicking a row's checkbox SHALL select every row shown between it and the last clicked checkbox. The tool SHALL show how many stories are selected. While a search hides some of the selected stories, the tool SHALL also show how many selected stories are hidden. Select-all, shift-click and clearing SHALL act only on the rows shown: they SHALL NOT select or deselect a story the search hides. A bulk edit and Delete selected SHALL apply to all selected stories, hidden ones included. The selection SHALL be separate from the story selected in the Editor tab, and SHALL be cleared when another backlog is opened. Stories removed from the backlog SHALL drop out of the selection.

#### Scenario: Select several
- **WHEN** the user ticks three rows
- **THEN** "3 selected" is shown

#### Scenario: Select all
- **WHEN** the user ticks the header checkbox
- **THEN** every row is selected, and ticking it again clears them all

#### Scenario: Select all skips frozen stories
- **WHEN** six rows are shown, two of them frozen, and the user ticks the header checkbox
- **THEN** the four stories that are not frozen are selected, "4 selected" is shown, and the header checkbox shows as fully ticked

#### Scenario: Frozen checkbox disabled
- **WHEN** a frozen story is shown
- **THEN** its checkbox is disabled and cannot be ticked

#### Scenario: Range select
- **WHEN** the user ticks the second row and then shift-clicks the checkbox of the fifth row
- **THEN** rows two to five are all selected

#### Scenario: Range select over a frozen story
- **WHEN** the fourth row is frozen and the user ticks the second row and then shift-clicks the fifth
- **THEN** rows two, three and five are selected and row four is not

#### Scenario: Selection independent of the editor
- **WHEN** rows are ticked in the Stories tab and the user opens another story in the Editor tab and returns
- **THEN** the same rows are still ticked

#### Scenario: Select all with a search
- **WHEN** a search shows 4 of 12 stories and the user ticks the header checkbox
- **THEN** those 4 stories are selected and the other 8 are not

#### Scenario: Clear with a search keeps hidden ticks
- **WHEN** 2 stories were ticked, a search then shows 4 other stories, and the user ticks and unticks the header checkbox
- **THEN** the 4 shown stories are not selected, and the 2 hidden ones still are

#### Scenario: Range select with a search
- **WHEN** a search shows stories that are not neighbours in the backlog and the user shift-clicks from the first shown row to the last
- **THEN** only the shown rows between them are selected

#### Scenario: Hidden selection is reported
- **WHEN** 3 stories are selected and a search hides 2 of them
- **THEN** the status shows "3 selected" and that 2 of them are hidden by the search

#### Scenario: Bulk edit reaches hidden selected stories
- **WHEN** 3 stories are selected, a search hides 2 of them, and the user applies an Epic to the selection
- **THEN** the confirmation names 3 stories and all 3 get the Epic

### Requirement: Dependency graph tab
The tool SHALL provide a Graph tab, shown when a backlog is open, that draws each story as a node and each dependency as an arrow from the story to the story it depends on. Dependencies SHALL be editable in the graph as well as in the Editor.

#### Scenario: Show the graph
- **WHEN** the user opens the Graph tab of a backlog where story B depends on story A
- **THEN** nodes for A and B are shown with an arrow between them

#### Scenario: Dependencies read left to right
- **WHEN** a story depends on other stories
- **THEN** it is drawn to the right of all of them, so every arrow points the same way

#### Scenario: Node content
- **WHEN** a node is shown
- **THEN** it shows the story's ID and Title, and is coloured by its epic

#### Scenario: Indicators on nodes
- **WHEN** a story is incomplete or has a dependency warning
- **THEN** its node carries the same red or amber indicator as its row in the Stories tab

#### Scenario: Edits show in the graph
- **WHEN** the user adds or removes a dependency in the Editor and returns to the Graph tab
- **THEN** the graph shows the change

#### Scenario: No links
- **WHEN** the backlog has no dependencies
- **THEN** the graph shows a message saying so, and the stories are listed below it

### Requirement: Zoom and pan the graph
The user SHALL be able to zoom and pan the graph. The view SHALL reset to fit when a different backlog is opened.

#### Scenario: Zoom with the wheel
- **WHEN** the user scrolls the wheel with Ctrl held over the graph
- **THEN** the graph zooms in or out around the pointer

#### Scenario: Zoom buttons
- **WHEN** the user uses the zoom in, zoom out or Fit buttons
- **THEN** the graph zooms by a step, or scales to fit the whole graph in the panel

#### Scenario: Zoom limits
- **WHEN** the user keeps zooming in or out
- **THEN** zoom stops at a minimum and maximum

#### Scenario: Pan by dragging
- **WHEN** the user drags the empty background
- **THEN** the view moves with the pointer, and nodes and arrows are not changed

#### Scenario: Pan by scrolling
- **WHEN** the user scrolls the wheel without Ctrl
- **THEN** the view moves vertically (horizontally with Shift)

#### Scenario: Keyboard
- **WHEN** the graph has focus and the user presses +, − or 0, or the arrow keys
- **THEN** it zooms in, zooms out, fits to view, or pans respectively

#### Scenario: Linking while zoomed
- **WHEN** the graph is zoomed or panned and the user drags a link
- **THEN** the link lands on the node under the pointer

#### Scenario: Selection kept
- **WHEN** the user zooms or pans
- **THEN** the selected node, its highlight and any link in progress are unchanged

### Requirement: Open a story from the graph
Selecting a node SHALL highlight that story's dependencies and dependents, and the user SHALL be able to open the story in the Editor.

#### Scenario: Highlight related stories
- **WHEN** the user selects a node
- **THEN** that story, everything it depends on directly or indirectly, and everything that depends on it directly or indirectly stay prominent, and all other nodes and arrows are dimmed

#### Scenario: Clear the highlight
- **WHEN** the user selects the same node again or the empty background
- **THEN** all nodes and arrows return to normal

#### Scenario: Open in the Editor
- **WHEN** the user activates the Open action for the selected node or double-clicks a node
- **THEN** the Editor tab opens on that story

#### Scenario: Keyboard access
- **WHEN** the user tabs to a node and presses Enter or Space
- **THEN** the node is selected as if clicked

### Requirement: Edit dependencies in the graph
The user SHALL be able to add and remove dependencies in the Graph tab. Changes SHALL be saved like any other edit and reflected in the Editor and Stories tab.

#### Scenario: Add by dragging
- **WHEN** the user drags from story B's link handle onto story A
- **THEN** B depends on A, an arrow is drawn from B to A, and the layout updates

#### Scenario: Add by keyboard
- **WHEN** a node is selected and the user chooses Link, then selects another node
- **THEN** the selected story depends on the chosen one

#### Scenario: Link an unlinked story
- **WHEN** the user links a story from the "No dependencies" list to a node in the graph
- **THEN** it moves into the graph with the new arrow

#### Scenario: Remove a dependency
- **WHEN** the user selects an arrow and presses Delete or uses the Remove action
- **THEN** that dependency is removed from the story

#### Scenario: Cycle rejected
- **WHEN** a link would make a story depend on itself, directly or through others
- **THEN** no dependency is added and a message says it would create a cycle

#### Scenario: Duplicate ignored
- **WHEN** the user links a story to one it already depends on
- **THEN** nothing changes

#### Scenario: Story without an ID
- **WHEN** a story has no ID
- **THEN** it cannot be linked in the graph, and it is shown as unavailable for linking

### Requirement: Stories without links in the graph
Stories that neither depend on another story nor are depended on SHALL be listed apart from the graph, not drawn as nodes in it.

#### Scenario: Unlinked stories listed
- **WHEN** a backlog has linked and unlinked stories
- **THEN** the graph holds only the linked stories, and the unlinked ones are listed under "No dependencies" with their ID and Title

#### Scenario: Open an unlinked story
- **WHEN** the user activates an entry of that list
- **THEN** the Editor tab opens on that story

### Requirement: Graph tolerates bad dependency data
The graph SHALL NOT fail on dependency data that the tool flags as a problem. A `Depends On` entry that names an existing story of another backlog of the data folder SHALL NOT count as unresolved (see the `cross-backlog-links` capability).

#### Scenario: Dangling reference
- **WHEN** a story lists a Depends On ID that no story has
- **THEN** the graph is drawn from the links that resolve, and a note lists the unresolved references

#### Scenario: Link to another backlog is not dangling
- **WHEN** a story lists `B3-BIL-0002`, an existing story of another backlog
- **THEN** no note lists `B3-BIL-0002` as unresolved

#### Scenario: Missing story with another backlog's initials
- **WHEN** a story lists `B3-BIL-0099` and the backlog with initials `B3` has no such story
- **THEN** the note lists `B3-BIL-0099` as unresolved

#### Scenario: Cycle in the file
- **WHEN** a file contains a dependency cycle
- **THEN** the graph is still drawn, the stories in the cycle carry the warning indicator, and a note says the backlog has a cycle

#### Scenario: Story without an ID
- **WHEN** a story has no ID
- **THEN** it takes no part in the graph and is listed with the unlinked stories

### Requirement: Graph groups linked stories into clusters
The Graph tab SHALL group linked stories into clusters: a cluster holds every story connected to one another by dependencies, directly or through other stories. Each cluster SHALL be drawn in its own band, labelled with its number and story count, and the bands SHALL be stacked vertically with a visible gap between them, the cluster with the most stories first. A story or arrow SHALL NOT be drawn in a band of another cluster.

#### Scenario: Unrelated chains are separate
- **WHEN** a backlog has a chain A, B, C of dependent stories and a separate chain P, Q that shares no story with it
- **THEN** the graph shows two bands, "Cluster 1 · 3 stories" holding A, B and C and "Cluster 2 · 2 stories" holding P and Q, and no node of one band shares a row of the other

#### Scenario: Dependent stories stay together
- **WHEN** a story depends on stories that themselves depend on others
- **THEN** all of them are in the same band

#### Scenario: Largest cluster first
- **WHEN** a backlog has clusters of 2, 5 and 3 stories
- **THEN** the bands are shown in the order 5, 3, 2, and ties keep the order of their first story in the backlog

#### Scenario: A link joins two clusters
- **WHEN** the user links a story of one cluster to a story of another
- **THEN** the two clusters are shown as one band

#### Scenario: Removing a link splits a cluster
- **WHEN** the user removes the only dependency joining two groups of stories
- **THEN** the groups are shown as two bands

### Requirement: Graph arrows do not cross nodes
An arrow in the Graph tab SHALL NOT pass through a node other than the two it connects. An arrow between stories more than one column apart SHALL be routed through the space between nodes of the columns it crosses.

#### Scenario: Arrow skipping a column
- **WHEN** story C depends on story A and a story B sits in the column between them
- **THEN** the arrow from C to A passes above or below B, not through it

#### Scenario: Crossings are kept low
- **WHEN** the stories of a column depend on stories at different heights in an earlier column
- **THEN** they are ordered so that arrows do not cross where an order without crossings exists

#### Scenario: Arrows stay selectable
- **WHEN** the user clicks or focuses a routed arrow
- **THEN** it is selected and can be removed as before

#### Scenario: Cycle arrows
- **WHEN** the backlog has a dependency cycle
- **THEN** the graph is still drawn and the arrow that closes the cycle is marked as before, and it need not avoid nodes

### Requirement: Graph detail levels
The Graph tab SHALL offer four levels, switched by a control next to the zoom controls: Stories (the graph as described by the other graph requirements), Features, Epics and Backlogs. At Features level each node SHALL be one feature of one epic, at Epics level one epic, and at Backlogs level one backlog of the data folder (see the `cross-backlog-links` capability). A node SHALL show its name and the number of stories it holds. A story with no ID, or with no Epic (or, at Features level, no Feature), SHALL take no part in the Features and Epics levels. Opening a backlog SHALL show the Stories level. The Features, Epics and Backlogs levels SHALL be read-only.

#### Scenario: Switch to Features
- **WHEN** the user chooses Features while stories of feature "Login" depend on stories of feature "Session"
- **THEN** the graph shows a node "Login" and a node "Session" with one arrow from Login to Session

#### Scenario: Same feature name in two epics
- **WHEN** two epics each have a feature named "Setup"
- **THEN** Features level shows two separate "Setup" nodes, each labelled with its epic

#### Scenario: Arrow weight
- **WHEN** three story dependencies run from stories of feature A to stories of feature B
- **THEN** one arrow joins A and B and is labelled 3

#### Scenario: Links inside a group
- **WHEN** a story of feature A depends on another story of feature A
- **THEN** no arrow is drawn for that link, and the node of A shows how many such internal links it holds

#### Scenario: Switch to Epics
- **WHEN** the user chooses Epics
- **THEN** each node is an epic, and an arrow joins two epics when any story of one depends on any story of the other

#### Scenario: Switch to Backlogs
- **WHEN** the user chooses Backlogs
- **THEN** each node is a backlog of the data folder, and an arrow joins two backlogs when any story of one depends on any story of the other

#### Scenario: Group with no link to another group
- **WHEN** all dependencies of a feature are between its own stories, or it has none
- **THEN** it is not drawn as a node and is listed under "No dependencies" with its story count

#### Scenario: Zoom, pan and clusters at every level
- **WHEN** the user zooms, pans, fits or selects a node at Features, Epics or Backlogs level
- **THEN** it behaves as at the Stories level, and connected groups are drawn together in one band labelled with its number and group count

#### Scenario: Level kept while the backlog changes
- **WHEN** the user returns to the Graph tab after editing a dependency in the Editor
- **THEN** the graph is shown at the level the user last chose and reflects the change

#### Scenario: Reset on another backlog
- **WHEN** the user opens a different backlog
- **THEN** the Graph tab shows the Stories level, fitted to view

### Requirement: Mutual dependency between groups
At Features and Epics levels, two groups that depend on each other through different stories SHALL be drawn with an arrow each way and a note naming them. This SHALL NOT be reported as a dependency cycle; the cycle note stays specific to the Stories level.

#### Scenario: Features depend on each other
- **WHEN** a story of feature A depends on a story of feature B and another story of B depends on another story of A, and no story cycle exists
- **THEN** Features level shows both arrows and a note "A and B depend on each other", and no dependency-cycle note or warning indicator

#### Scenario: Real cycle still reported
- **WHEN** the backlog has a dependency cycle between stories
- **THEN** the Stories level reports it as before

### Requirement: Inspect a group link without editing
At Features and Epics levels, selecting a node or an arrow SHALL list the story dependencies behind it, and no dependency SHALL be added or removed there.

#### Scenario: Select an arrow
- **WHEN** the user selects the arrow from feature A to feature B
- **THEN** the story links it stands for are listed, each as "<ID> <Title> depends on <ID> <Title>"

#### Scenario: Open from the list
- **WHEN** the user activates a story in that list
- **THEN** the Editor tab opens on that story

#### Scenario: Show at story level
- **WHEN** the user activates the "Show stories" action for the selection
- **THEN** the Stories level opens with the stories of the selected group or link highlighted

#### Scenario: Highlight related groups
- **WHEN** the user selects a group node
- **THEN** the groups it depends on and that depend on it, directly or indirectly, stay prominent and the rest are dimmed

#### Scenario: No link editing
- **WHEN** the level is Features or Epics
- **THEN** there are no link handles, and the Link and Remove dependency actions are disabled

### Requirement: Story dependencies
Each story SHALL have an optional list of stories it depends on, stored in the `Depends On` column as story IDs separated by semicolons (for example `IAM-0001;IAM-0003`). On the story form the user SHALL be able to add and remove dependencies by picking from the other stories in the backlog that have an ID, listed by ID and label. A story SHALL NOT be offered as a dependency of itself, and the same story SHALL NOT be listed twice. The form SHALL also show, read-only, the stories that depend on the open story ("Required by"), derived from the other stories' `Depends On` and not stored. Each listed story SHALL be a link that opens that story in the Editor tab. A story without an ID SHALL show that an ID is assigned once an Epic is set, and cannot be linked until then.

#### Scenario: Add dependency
- **WHEN** the user picks `IAM-0001` in the Depends on picker of story `IAM-0003`
- **THEN** the `Depends On` cell of `IAM-0003` contains `IAM-0001` and the story form lists it

#### Scenario: Several dependencies
- **WHEN** the user adds `IAM-0001` and then `DD-0002`
- **THEN** the cell contains `IAM-0001;DD-0002`

#### Scenario: Remove dependency
- **WHEN** the user removes `IAM-0001` from the list
- **THEN** it no longer appears in the list or the cell

#### Scenario: Not offered twice or to itself
- **WHEN** the picker is opened on `IAM-0003` which already depends on `IAM-0001`
- **THEN** neither `IAM-0003` nor `IAM-0001` is offered

#### Scenario: Required by
- **WHEN** `IAM-0003` depends on `IAM-0001` and the user opens `IAM-0001`
- **THEN** "Required by" lists `IAM-0003`, and nothing is added to `IAM-0001`'s own cell

#### Scenario: Open a related story
- **WHEN** the user clicks a listed dependency
- **THEN** that story is selected in the Editor tab

#### Scenario: Story without an ID
- **WHEN** a story has no Epic yet
- **THEN** the form says an ID is assigned once an Epic is set

### Requirement: Dependency cycles are rejected
The tool SHALL NOT allow a dependency that would create a cycle, directly or through other stories. Such stories SHALL NOT be offered in the picker.

#### Scenario: Direct cycle
- **WHEN** `IAM-0003` depends on `IAM-0001`
- **THEN** `IAM-0003` is not offered as a dependency of `IAM-0001`

#### Scenario: Indirect cycle
- **WHEN** `C` depends on `B` and `B` depends on `A`
- **THEN** `C` is not offered as a dependency of `A`

### Requirement: Dependency data problems are flagged
When a loaded file has dependency data the tool cannot honour, it SHALL show a warning on the affected story's form, the story list and the Stories tab, and SHALL keep the data unchanged until the user changes it. The cases are: a `Depends On` entry that matches no story ID in the backlog (dangling), a story that depends on itself, a cycle already present in the file, and an entry that named an ID held by more than one story in the file (ambiguous). These warnings SHALL be advisory and SHALL NOT block saving.

#### Scenario: Dangling reference
- **WHEN** a loaded story lists `XYZ-0009` and no story has that ID
- **THEN** the story shows a warning naming `XYZ-0009`, and the value is written back unchanged

#### Scenario: Cycle in the file
- **WHEN** a loaded file has `A` depending on `B` and `B` depending on `A`
- **THEN** both stories show a cycle warning

#### Scenario: Ambiguous reference
- **WHEN** two loaded stories both have the ID `IAM-0001` and a third lists `IAM-0001`
- **THEN** the third shows a warning that `IAM-0001` is ambiguous, and the entry is not rewritten

#### Scenario: Warning clears
- **WHEN** the user removes the dangling entry
- **THEN** the warning disappears

### Requirement: Review suggestions are part of the editor
The story form, story list and Review tab SHALL display and apply review suggestions as described by the `backlog-review-suggestions` capability. Applying a suggestion SHALL be treated as an edit: it SHALL be autosaved like any other edit, SHALL keep story IDs derived from Epic and position, and SHALL keep `Depends On` links following their stories.

#### Scenario: Applied suggestion is saved
- **WHEN** the user applies a suggestion that changes a story's Epic
- **THEN** the story is renumbered, links to it are rewritten, and the backlog autosaves as it does for a manual Epic change

### Requirement: Move to Proposed button
The story form SHALL show a **Move to Proposed** button in the same row as the story ID. It SHALL appear only in the Editor tab's form, not in the Proposed tab's, and SHALL act on the open story only. Its behavior is defined by the story-proposals and backlog-review-suggestions capabilities.

#### Scenario: Button placement
- **WHEN** a story with an ID is open in the Editor tab
- **THEN** Move to Proposed is shown beside `ID: <code>`

#### Scenario: Not in the Proposed tab
- **WHEN** a story is open in the Proposed tab
- **THEN** the form has no Move to Proposed button

### Requirement: Resizable list panel
On the Editor, Proposed and Lexicon tabs, a draggable divider SHALL separate the list panel from the form beside it. Dragging the divider SHALL change the width of the list panel and the form SHALL take the remaining width. The width SHALL stay between a minimum and a maximum, so that neither the list nor the form can be dragged out of sight. Each of the three tabs SHALL have its own width: resizing one SHALL NOT change the others. The width SHALL be stored in the browser (not in the backlog, `data/` or on the server) and applied again when the page is reopened. Double-clicking the divider SHALL reset that tab's width to 260px. A stored value that is missing, not a number or outside the limits SHALL be replaced by the nearest allowed width, or the default when it is not a number, and an unavailable browser store SHALL NOT break the page (the width then lasts until the page is closed). When the layout stacks, at a window width of 800px or less, the divider SHALL NOT be shown and the stored width SHALL NOT apply. Resizing SHALL NOT change the backlog, the proposals or the lexicon.

#### Scenario: Drag the divider
- **WHEN** the user drags the Editor tab's divider 100px to the right
- **THEN** the story list is 100px wider than before and the story form is narrower by the same amount

#### Scenario: Limits
- **WHEN** the user drags the divider further than the maximum width, or narrower than the minimum
- **THEN** the list stops at the maximum or minimum width

#### Scenario: Width kept after reload
- **WHEN** the user widens the Proposed tab's list and reloads the page
- **THEN** the Proposed tab's list has the width the user set

#### Scenario: Tabs are independent
- **WHEN** the user widens the Editor tab's list
- **THEN** the Proposed and Lexicon tabs' lists keep their own widths

#### Scenario: Reset
- **WHEN** the user double-clicks the divider of a tab whose list was resized
- **THEN** the list returns to 260px and the stored width is cleared

#### Scenario: Bad stored value
- **WHEN** the stored width for a tab is `abc`
- **THEN** the tab uses the 260px default

#### Scenario: Stacked layout
- **WHEN** the window is 800px wide or narrower
- **THEN** no divider is shown and the list and form are stacked as before

### Requirement: Resizable Stories table columns
In the Stories tab, each column header (the selection column excluded) SHALL have a drag handle on its right edge. Dragging a handle SHALL change the width of that column only, between a minimum and a maximum width. Dragging a handle SHALL NOT sort the table or select anything, and clicking a header's sort button SHALL still sort. Column text wider than its column SHALL be cut off with an ellipsis and the full text SHALL remain available in the cell's tooltip. Each column's width SHALL be stored in the browser and applied again when the page is reopened, with the same fallbacks for a missing, invalid or out-of-range value and an unavailable browser store as the list panel. The table SHALL fill the width of its container: when the columns are narrower than the container, an extra empty column at the right SHALL take the difference, and when they are wider the columns SHALL be narrowed to fit, each giving up a share of its width above the minimum, so that the table does not scroll sideways. The stored widths SHALL NOT change when this happens and SHALL apply again when the container is wider. Only when even the minimum widths do not fit the container MAY the table scroll sideways. Dragging or fitting a column SHALL NOT widen it beyond the room the other columns leave. Double-clicking a handle SHALL set that column to the width of its widest text, header included, but no wider than the maximum column width, like double-clicking a column border in a spreadsheet. When the widened column does not fit beside the others, the other columns SHALL shrink to the minimum width one after the other, in the order Depends On, Title, Feature, Epic, Sprint points, ID, until it fits or none can shrink further; columns not needed for the room SHALL keep their widths. Columns the user has not resized SHALL keep their default width. Resizing SHALL NOT change the backlog, the sort, the search, the filters or the selection.

#### Scenario: Drag a column
- **WHEN** the user drags the Title column's handle 80px to the right
- **THEN** the Title column is 80px wider and the other columns keep their widths

#### Scenario: Dragging does not sort
- **WHEN** the user drags a column handle and releases it
- **THEN** the table's sort order is unchanged

#### Scenario: Long text
- **WHEN** an Epic name is wider than the Epic column
- **THEN** the cell shows the start of the name with an ellipsis and hovering shows the full name

#### Scenario: Widths kept after reload
- **WHEN** the user narrows the Feature column and reloads the page
- **THEN** the Feature column has the width the user set

#### Scenario: Fit a column to its text
- **WHEN** the user double-clicks the Epic column's handle and the longest Epic name needs 230px
- **THEN** the Epic column is about 230px wide plus its padding, no Epic name is cut off, and the width is kept after a reload

#### Scenario: Fit takes room from the others in order
- **WHEN** the columns fill the container and the user double-clicks the Epic column, whose text needs 100px more than it has
- **THEN** the Depends On column shrinks (to its minimum if it must) and then the Title column, as far as needed to give the 100px, and Feature, Sprint points and ID keep their widths

#### Scenario: Fit stops at the maximum
- **WHEN** the user double-clicks a column whose widest text needs more than the maximum column width
- **THEN** the column is set to the maximum width and longer text is still cut off with an ellipsis

#### Scenario: Window too narrow for the columns
- **WHEN** the user sets columns totalling 1400px and the container is 1000px wide
- **THEN** the columns are shown narrower so the table fits, with no horizontal scrollbar, and widening the window to 1400px shows the widths the user set

#### Scenario: Dragging into no room
- **WHEN** the columns fill the container and the user drags a column handle to the right
- **THEN** the column does not grow and the table does not scroll

#### Scenario: Wide window
- **WHEN** the columns together are narrower than the Stories tab's container
- **THEN** the table still spans the container and the columns the user did not widen keep their widths

### Requirement: Collapse and expand story groups
In the story panel of the Editor tab, the user SHALL be able to collapse and expand every Epic group, and every Feature group, with one control each. Stories belong to exactly one Epic and one Feature, so the panel has two levels of group: Epic, then Feature, then stories. The panel SHALL show two toggle buttons, one for Epics and one for Features. The Epic button SHALL read "Collapse epics" while at least one Epic group is expanded and "Expand epics" when all are collapsed; the Feature button SHALL read "Collapse features" or "Expand features" by the same rule over all Feature groups, including those inside a collapsed Epic. Collapsing all Epics SHALL show only the Epic heads. Collapsing all Features SHALL leave the Epic groups as they are and show no stories, only the Feature heads of every expanded Epic. Each button SHALL change only the groups of its own level, so expanding a collapsed Epic shows its Features as they were. Collapsing or expanding SHALL NOT change the backlog, the order of rows in the saved file, the selection, or the dragging of groups.

The collapsed state of each Epic and each Feature SHALL be remembered in the browser, separately for each backlog file, and SHALL be restored when the backlog is opened again, including after a reload. A group is identified by its Epic name (and Feature name), not by a story ID. An Epic or Feature that has no remembered state, including one that is new or renamed, SHALL start expanded. The remembered state of an Epic or Feature that is no longer in the loaded backlog, because its stories were deleted, moved or renamed, or because the backlog changed on disk and was re-read, SHALL be forgotten; this SHALL NOT happen while the backlog is still loading, while another backlog file is being opened, or when the file cannot be read. When the browser cannot store the state, the controls SHALL still work until the page closes.

When a story appears inside a collapsed group, the panel SHALL expand only that story's Feature group and the Epic group that holds it, and SHALL leave the state of every other group unchanged. This SHALL happen when a story is added with "Add story", when a story is accepted from the Proposed tab (for each accepted story), and when the Epic or Feature of the selected story changes. The Proposed tab's story list SHALL NOT have the bulk buttons and SHALL NOT remember its collapsed state.

#### Scenario: Collapse all epics
- **WHEN** the panel shows the Epics "Billing" and "Onboarding" expanded and the user presses "Collapse epics"
- **THEN** only the heads of "Billing" and "Onboarding" are shown, and the button now reads "Expand epics"

#### Scenario: Collapse all features keeps epics open
- **WHEN** both Epics are expanded and the user presses "Collapse features"
- **THEN** each Epic still shows its Feature heads, no story rows are shown, and the button now reads "Expand features"

#### Scenario: Levels are independent
- **WHEN** the user collapses all Features, then collapses all Epics, then expands the Epic "Billing"
- **THEN** "Billing" shows its Feature heads, all collapsed, and "Onboarding" is still collapsed

#### Scenario: Expand all features inside a collapsed epic
- **WHEN** the Epic "Billing" is collapsed, one of its Features is expanded, and the user looks at the Feature button
- **THEN** it reads "Collapse features", because that hidden Feature is still expanded

#### Scenario: State survives a reload
- **WHEN** the user collapses the Feature "Pay" of "Billing" in `shop.csv` and reloads the page
- **THEN** after the backlog is opened, "Pay" is still collapsed, and the state of another backlog file is unaffected

#### Scenario: Deleted feature is forgotten
- **WHEN** the Feature "Pay" of "Billing" is collapsed and the user deletes its last story, then adds a story with Epic "Billing" and Feature "Pay"
- **THEN** "Pay" is expanded, because its earlier state was forgotten when the group disappeared

#### Scenario: Refresh after an outside edit
- **WHEN** the Epic "Billing" is collapsed, the backlog file is edited outside the tool so that "Billing" no longer exists, and the tool re-reads the file when the tab regains focus
- **THEN** the remembered state of "Billing" is forgotten, and the other Epics keep theirs

#### Scenario: Nothing is forgotten while loading
- **WHEN** the user switches to another backlog file and its stories have not loaded yet
- **THEN** the remembered state of the previous file is unchanged, and so is that of the new file

#### Scenario: New group starts expanded
- **WHEN** the user gives a story a new Epic "Reporting" while all Epics are collapsed
- **THEN** "Reporting" is expanded and the other Epics stay collapsed

#### Scenario: Add story into a collapsed group
- **WHEN** the group "(No epic)" with its Feature "(No feature)" is collapsed, other groups are in mixed states, and the user adds a story
- **THEN** the new story is visible and selected, only "(No epic)" and "(No feature)" were expanded, and every other group is as it was

#### Scenario: Accept a story into a collapsed feature
- **WHEN** the Feature "Pay" of "Billing" is collapsed, the Feature "Refund" of "Billing" is collapsed, and the user accepts a proposed story whose Epic is "Billing" and Feature is "Pay"
- **THEN** "Billing" and "Pay" are expanded and show the accepted story, and "Refund" is still collapsed

#### Scenario: Edit the epic of the selected story into a collapsed group
- **WHEN** the selected story is moved by the form from "Billing" to the collapsed Epic "Onboarding", Feature "Signup", which is also collapsed
- **THEN** "Onboarding" and "Signup" are expanded and the story is shown, selected

#### Scenario: Proposed tab unchanged
- **WHEN** the user opens the Proposed tab
- **THEN** its story list has no collapse-all buttons, and its groups can still be folded one at a time as before

### Requirement: Frozen stories are read-only
A story is **frozen** when its `Frozen` cell holds `Yes`. Only `jois-story-plan` freezes stories (see the `frozen-stories` capability); the portal SHALL offer no way to freeze or unfreeze a story: no toggle on the story form, no button on an Epic or Feature header, no bulk action in the Stories tab and no keyboard shortcut. A frozen story SHALL be marked as frozen on its row in the story list, on its row in the Stories tab and on its form.

The form of a frozen story SHALL show every field read-only: Epic, Feature, Title, As a, I want, So that, Sprint points, its own Depends On, the acceptance criteria, Notes and Clarifications. The form SHALL say that the story is frozen because it is part of a slice, and that a change to it is made by a new story that supersedes it. The Depends On entries of other stories that name a frozen story SHALL stay editable, and a frozen story SHALL be offered in the Depends on picker of other stories like any other story. Ctrl+Up/Down SHALL select a frozen story like any other.

A frozen story SHALL NOT be draggable (see "Reorder unfrozen stories by drag and drop"), SHALL NOT be moved to Proposed (see the `story-proposals` capability), SHALL NOT be migrated to another backlog (see the `story-migration` capability) and SHALL NOT be deleted: Alt+D SHALL do nothing for it and the user SHALL be told that a frozen story cannot be deleted, and the Delete story button SHALL be disabled for it with the hint "A frozen story cannot be deleted". Its checkbox in the Stories tab SHALL be disabled, so Delete selected, Bulk edit and Migrate never reach it (see "Multi-select in the Stories tab"). Applying a review suggestion to a frozen story is covered by the `backlog-review-suggestions` capability.

#### Scenario: Form of a frozen story
- **WHEN** the user opens a frozen story in the Editor tab
- **THEN** the form is marked frozen, every field is read-only, and a note says a change is made by a superseding story

#### Scenario: No freeze or unfreeze control
- **WHEN** the user looks at the story form, an Epic header, a Feature header and the bulk bar of the Stories tab
- **THEN** none of them offers to freeze, unfreeze or lock a story

#### Scenario: Marked in the lists
- **WHEN** a frozen story is listed in the Editor tab and in the Stories tab
- **THEN** both rows show it as frozen

#### Scenario: Dependency on a frozen story stays editable
- **WHEN** the user adds the frozen story `B1-IAM-0002` to the Depends on list of the unfrozen story `B1-IAM-0005`
- **THEN** the change is made and saved, and `B1-IAM-0002` is unchanged

#### Scenario: Cannot be dragged
- **WHEN** the user tries to drag a frozen story
- **THEN** it does not move

#### Scenario: Cannot be deleted
- **WHEN** the user presses Alt+D on a frozen story
- **THEN** the story is not deleted and a message says a frozen story cannot be deleted

#### Scenario: Delete story disabled
- **WHEN** a frozen story is open in the Editor tab
- **THEN** the Delete story button is disabled and its hint says a frozen story cannot be deleted

#### Scenario: Not selectable in the Stories tab
- **WHEN** a frozen story is shown in the Stories tab
- **THEN** its checkbox is disabled

### Requirement: Story IDs carry initials, epic prefix and number
Every story with a non-blank Epic SHALL have an ID of the form `<INITIALS>-<PREFIX>-<NNNN>`, stored whole in the `ID` column, where `<NNNN>` is four digits. `<INITIALS>` SHALL be the initials of the backlog the story is in (see the `backlog-initials` capability); they hold no hyphen, so the parts of an ID can be told apart. `<PREFIX>` SHALL be the uppercased initials of the words of the story's Epic, ignoring `&` and other punctuation (`Identity & Access Management` gives `IAM`, `Data Delivery` gives `DD`), as fixed below. A story with a blank Epic SHALL have no ID. For an unfrozen story the number SHALL be the lowest number, counting from 1, that no frozen story with the same initials and prefix holds, taken in the order of the backlog's rows among the unfrozen stories with the same Epic.

The prefix of an Epic SHALL be fixed from its first frozen story: from then on every story of that Epic, frozen or not, uses that prefix, whatever the order of the Epics. For the Epics that hold no fixed prefix, if the initials of two different Epics are equal, the Epic that occurs first in the backlog SHALL keep the prefix and each later one SHALL take the prefix with the next free digit appended (`DD` in use, `Digital Dashboards` becomes `DD1`, a third Epic with those initials becomes `DD2`); a prefix that another Epic already holds SHALL be skipped.

A **frozen** story SHALL keep its ID: recomputing SHALL NOT change it, and its number SHALL NOT be given to another story, now or later, because a frozen story is never deleted. Numbers may therefore have gaps.

The ID is not fixed for unfrozen stories: the tool SHALL recompute their IDs whenever a story is added, deleted, reordered or moved to another Epic, when an Epic is committed, when the backlog's initials change, and when a backlog is loaded. An ID that lacks the backlog's initials, as in an older file (`IAM-0003`), SHALL gain them when the backlog is loaded (`B1-IAM-0003`). New stories SHALL be placed after the other stories of their Epic. Whenever recomputing changes a story's ID, every `Depends On` entry in the backlog that referred to the old ID SHALL be rewritten to the new ID, so each link keeps pointing at the same story. The ID SHALL be shown on the story form as read-only text and SHALL NOT be editable.

An Epic SHALL count as committed when the Epic field loses focus or a suggestion is chosen; while the user is typing in it the story's ID SHALL NOT change.

#### Scenario: ID from initials, epic and position
- **WHEN** the backlog's initials are `B1` and the epic "Identity & Access Management" has three stories
- **THEN** their IDs are `B1-IAM-0001`, `B1-IAM-0002` and `B1-IAM-0003` in row order

#### Scenario: New story goes to the bottom
- **WHEN** a fourth story is committed to that epic
- **THEN** it becomes `B1-IAM-0004` and the other IDs are unchanged

#### Scenario: Not changed while typing
- **WHEN** the user is typing a new Epic into a story and has not left the field
- **THEN** the story's ID has not changed yet

#### Scenario: Equal epic initials get a digit
- **WHEN** epic "Data Delivery" occurs before epic "Digital Dashboards" and none of their stories is frozen
- **THEN** the first epic's IDs start `B1-DD-` and the second's start `B1-DD1-`

#### Scenario: A third epic with the same initials
- **WHEN** epic "Dynamic Dashboards" occurs after those two epics
- **THEN** its IDs start `B1-DD2-`

#### Scenario: Blank epic has no ID
- **WHEN** a story has a blank Epic
- **THEN** its ID is blank and no other story can depend on it

#### Scenario: Delete closes the gap
- **WHEN** `B1-IAM-0002` of three unfrozen IAM stories is deleted
- **THEN** the former `B1-IAM-0003` becomes `B1-IAM-0002` and dependencies on it name `B1-IAM-0002`

#### Scenario: Move to another epic
- **WHEN** story `B1-IAM-0002` is moved to the epic "Data Delivery" and `B1-DD-0001` is its last story, and another story depends on `B1-IAM-0002`
- **THEN** the moved story becomes `B1-DD-0002`, the former `B1-IAM-0003` becomes `B1-IAM-0002`, and each dependency names the same story as before

#### Scenario: Swapped IDs keep links
- **WHEN** `B1-IAM-0001` and `B1-IAM-0002` swap places and a third story depended on `B1-IAM-0001`
- **THEN** the third story now depends on `B1-IAM-0002`, which is the same story as before

#### Scenario: Older IDs gain the initials on load
- **WHEN** a file whose stories have the IDs `IAM-0001` and `IAM-0002`, the second depending on the first, is loaded in a backlog with the initials `B1`
- **THEN** the stories become `B1-IAM-0001` and `B1-IAM-0002` and the dependency names `B1-IAM-0001`

#### Scenario: Frozen story keeps its ID
- **WHEN** `B1-IAM-0002` is frozen and an unfrozen story is dropped above it
- **THEN** the frozen story is still `B1-IAM-0002` and the dropped story takes the lowest free number

#### Scenario: Frozen number is not reused
- **WHEN** `B1-IAM-0001` to `B1-IAM-0003` are frozen and a new story is added to the epic
- **THEN** the new story becomes `B1-IAM-0004`

#### Scenario: Prefix stays once frozen
- **WHEN** "Data Delivery" holds the frozen story `B1-DD-0001`, "Digital Dashboards" holds `B1-DD1-0001`, and the user drops "Digital Dashboards" above "Data Delivery"
- **THEN** each epic keeps its prefix and the frozen story is still `B1-DD-0001`

### Requirement: Renumber unfrozen stories in the displayed order
Beside the Add story button in the story panel of the Editor tab there SHALL be a Renumber button. Pressing it SHALL make the file order match what the panel shows within each Epic, by gathering the rows of each Feature into one block in the order the features are shown, and then renumber the stories as described in "Story IDs carry initials, epic prefix and number". Rows of other Epics SHALL keep their positions. A frozen story SHALL keep its ID, and its Epic SHALL keep the prefix of that ID. Before changing anything the button SHALL ask the user to confirm, saying how many stories get a new ID. The button SHALL be disabled, with a tooltip saying why, when pressing it would change no row and no ID. Open review suggestions of a story whose ID changes SHALL follow the story to its new ID. The change SHALL be saved through the normal auto-save and the selected story SHALL stay selected.

#### Scenario: Suggestions follow Renumber
- **WHEN** the story `B1-BI-0003` has an open review suggestion and Renumber gives it the ID `B1-BI-0002`
- **THEN** the suggestion is shown on that story, now listed under `B1-BI-0002`, and no suggestion is reported as no longer matching a story

#### Scenario: Interleaved features are gathered
- **WHEN** the rows of "Billing" are Pay, Refund, Pay and the user presses Renumber and confirms
- **THEN** the rows become Pay, Pay, Refund and the stories are numbered `B1-BI-0001` to `B1-BI-0003` in the order the panel shows them

#### Scenario: Frozen story kept
- **WHEN** `B1-BI-0002` is frozen and the user presses Renumber and confirms
- **THEN** it is still `B1-BI-0002` and the unfrozen stories of its Epic take the lowest free numbers around it

#### Scenario: Links follow
- **WHEN** a story depends on `B1-BI-0003` and Renumber gives that story the ID `B1-BI-0002`
- **THEN** the dependency now names `B1-BI-0002`

#### Scenario: Declined
- **WHEN** the user presses Renumber and cancels the confirmation
- **THEN** nothing changes and nothing is saved

#### Scenario: Nothing to renumber
- **WHEN** every Feature's rows are already together and every ID already follows position
- **THEN** the Renumber button is disabled and its tooltip says the IDs already follow the order shown

#### Scenario: Other epics untouched
- **WHEN** Renumber gathers the features of "Billing"
- **THEN** the rows of other Epics keep their positions in the saved file

### Requirement: Reorder unfrozen stories by drag and drop
In the story panel of the Editor tab, the user SHALL be able to drag an unfrozen story and drop it between two stories of an Epic group, above the first or below the last. A frozen story SHALL NOT be draggable. Other stories MAY be dropped between or around frozen stories; a frozen story keeps its ID wherever the stories around it land. Dropping within the story's own group SHALL reorder it. Dropping into another Epic's group SHALL set the story's Epic to that group's Epic and place it at the dropped position. Dropping onto the "(No epic)" group SHALL have no effect. A drop SHALL show where the story will land while dragging, SHALL keep the story selected, and SHALL be saved through the normal auto-save. Reordering within a group SHALL change the saved order of that group's rows only and SHALL NOT move the rows of other Epics or change the order of the groups. IDs and dependencies SHALL be updated as described in "Story IDs carry initials, epic prefix and number". Open review suggestions of a story whose ID changes SHALL follow the story to its new ID.

#### Scenario: Reorder within an epic
- **WHEN** the user drags the third story of "Billing" above the first and none is frozen
- **THEN** it is listed first in the group, its ID becomes `...-0001`, the other two become `-0002` and `-0003`, and the CSV rows of the group are in the new order

#### Scenario: Move to another epic
- **WHEN** the user drags a story from "Billing" and drops it between the first and second stories of "Onboarding"
- **THEN** its Epic is "Onboarding", it is listed second in that group with the next free number of that group, and the unfrozen stories after it are renumbered

#### Scenario: Drop at the end
- **WHEN** the user drops a story below the last story of a group
- **THEN** it becomes the last story of that group

#### Scenario: Other rows untouched
- **WHEN** a story is reordered within its group
- **THEN** the rows of other Epics keep their positions in the saved file and the groups keep their order

#### Scenario: Drop on no epic
- **WHEN** the user drops a story on the "(No epic)" group
- **THEN** nothing changes

#### Scenario: Selection kept
- **WHEN** the selected story is dragged to a new place
- **THEN** it is still the selected story and the form still shows it

#### Scenario: Dropped where it started
- **WHEN** a story is dropped at its own position
- **THEN** nothing changes and nothing is saved

#### Scenario: Frozen story cannot be dragged
- **WHEN** the user tries to drag a frozen story
- **THEN** it does not move

#### Scenario: Dropped next to a frozen story
- **WHEN** an unfrozen story is dropped above the frozen `B1-IAM-0002`
- **THEN** the frozen story keeps `B1-IAM-0002` and the dropped story takes the lowest free number

#### Scenario: Suggestions follow a dragged story
- **WHEN** the story `B1-IAM-0002` has an open review suggestion and dragging another story above it gives it the ID `B1-IAM-0003`
- **THEN** the suggestion is shown on that story, now listed under `B1-IAM-0003`, and no suggestion is reported as no longer matching a story

### Requirement: Move groups by drag and drop
In the story panel of the Editor tab, the user SHALL be able to drag an Epic head or a Feature head, expanded or collapsed, and drop it between two groups of the same level. An Epic SHALL be dropped between epics, above the first or below the last. A Feature SHALL be dropped only among the features of its own Epic, above the first or below the last. The whole group SHALL move as one block: all its stories keep their relative order and sit together at the new place. The "(No epic)" group SHALL NOT be draggable, and dropping a Feature onto another Epic SHALL have no effect. A frozen story moves with its group and keeps its ID. While dragging, the panel SHALL show a drop line above or below the row where the group will land, in the style used for dragging a single story. The dragged group's stories SHALL stay as they are in the file apart from this move, and the selected story SHALL stay selected. The change SHALL be saved through the normal auto-save, and IDs and dependencies SHALL be updated as described in "Story IDs carry initials, epic prefix and number". Open review suggestions of a story whose ID changes SHALL follow the story to its new ID.

#### Scenario: Suggestions follow a moved group
- **WHEN** the story `B1-BI-0003` has an open review suggestion and moving its feature gives it the ID `B1-BI-0001`
- **THEN** the suggestion is shown on that story as before, now listed under `B1-BI-0001`, and it is saved with the review file

#### Scenario: Move a feature within its epic
- **WHEN** "Billing" lists the features Pay, Refund and Invoice, and the user drops Invoice above Pay
- **THEN** the panel lists Invoice, Pay, Refund; the stories of Invoice come first in the epic's rows of the saved file, and the epic's stories are numbered `...-0001` onward in that order

#### Scenario: Move a collapsed epic
- **WHEN** the epic "Onboarding" is collapsed and the user drops it above "Billing"
- **THEN** all stories of Onboarding appear before those of Billing, in their previous order, and the groups are shown in the new order

#### Scenario: Feature stays in its epic
- **WHEN** the user drops the feature Pay of "Billing" on the group "Onboarding"
- **THEN** nothing changes and nothing is saved

#### Scenario: No epic cannot be dragged
- **WHEN** the user tries to drag the "(No epic)" head
- **THEN** it does not move

#### Scenario: Other rows untouched by a feature move
- **WHEN** a feature is moved inside its epic
- **THEN** the rows of other Epics keep their positions in the saved file

#### Scenario: Frozen story moves with its group
- **WHEN** the feature Pay holds the frozen story `B1-BI-0002` and the feature is dropped below Refund
- **THEN** the frozen story is still `B1-BI-0002`, and the unfrozen stories take the lowest free numbers in the new order

#### Scenario: Epic order changes a shared prefix
- **WHEN** "Data Delivery" and "Digital Dashboards" both start with `DD`, none of their stories is frozen, and the user drops the second above the first
- **THEN** the stories of "Digital Dashboards" are numbered `B1-DD-` and those of "Data Delivery" `B1-DD1-`, and `Depends On` links follow their stories

#### Scenario: Epic order keeps a fixed prefix
- **WHEN** "Data Delivery" holds a frozen story `B1-DD-0001` and the user drops "Digital Dashboards", whose prefix is `DD1`, above it
- **THEN** both epics keep their prefixes and the frozen story is still `B1-DD-0001`

#### Scenario: Dropped where it started
- **WHEN** a group is dropped at its own position
- **THEN** nothing changes and nothing is saved

### Requirement: Delete selected unfrozen stories
When at least one story is selected in the Stories tab, the bulk bar SHALL offer **Delete selected (N)**, N being the number of selected stories. It SHALL ask for confirmation naming how many stories will be deleted before changing anything. Deleting SHALL apply to every selected story, hidden ones included. A frozen story cannot be selected (see "Multi-select in the Stories tab"), so it is never deleted this way. Deleted stories SHALL have their IDs removed from the `Depends On` of the stories that remain, and the remaining stories SHALL be renumbered once as described in "Story IDs carry initials, epic prefix and number". The deleted stories SHALL leave the selection, and the change SHALL save through the normal auto-save.

#### Scenario: Delete several
- **WHEN** four unfrozen stories are selected and the user clicks Delete selected (4) and confirms
- **THEN** the four are removed, the remaining stories are renumbered, and the selection is empty

#### Scenario: Cancel
- **WHEN** the user cancels the confirmation
- **THEN** no story is deleted and the selection is kept

#### Scenario: Frozen stories are skipped
- **WHEN** five stories are shown, two are frozen, and the user ticks select-all and deletes and confirms
- **THEN** the three unfrozen stories are deleted, the two frozen ones remain, and the confirmation named 3 stories

#### Scenario: Only frozen stories selected
- **WHEN** every story shown is frozen and the user ticks the header checkbox
- **THEN** no story is selected and Delete selected is not offered

### Requirement: Bulk edit selected unfrozen stories
When at least one story is selected in the Stories tab, the tool SHALL show a bulk edit bar with an Epic text field and a Feature text field. The Epic and Feature fields SHALL suggest the values already used in the backlog, and an empty field SHALL mean "no change"; the tool SHALL NOT clear an Epic or Feature in bulk. The Apply button SHALL be disabled until at least one of the two is set. Applying SHALL first ask for confirmation naming what will change and how many stories are affected; when the Epic change gives stories new IDs, the confirmation SHALL say so. A frozen story cannot be selected (see "Multi-select in the Stories tab"), so a bulk edit never reaches it. On confirmation the tool SHALL set only the chosen fields on every selected story, place the stories whose Epic changed at the bottom of the new Epic in their current row order, recompute IDs and rewrite dependencies as described in "Story IDs carry initials, epic prefix and number", leave all other fields and unselected stories untouched, keep the selection, reset the bar to "no change", and save through the normal auto-save. If the user cancels, nothing SHALL change. There SHALL be no undo.

#### Scenario: Set priority only
- **WHEN** 10 stories are selected and the bulk edit bar is shown
- **THEN** the bar offers only an Epic field and a Feature field, and no Priority control

#### Scenario: Change epic
- **WHEN** 4 unfrozen stories are selected, Epic is set to "Billing", and the user applies and confirms
- **THEN** those 4 stories have Epic "Billing", their Feature and Title are unchanged, and the list shows them under "Billing"

#### Scenario: Change epic renumbers
- **WHEN** 2 stories `B1-IAM-0001` and `B1-IAM-0002` are moved to epic "Billing & Invoicing", which already has 3 stories, and a third story depends on `B1-IAM-0001`
- **THEN** the two stories become `B1-BI-0004` and `B1-BI-0005` in their previous order, the remaining IAM stories are renumbered from `B1-IAM-0001`, and the third story's dependency names `B1-BI-0004`

#### Scenario: Confirmation mentions new IDs
- **WHEN** the user clicks Apply with an Epic that differs from the selected stories' current Epics
- **THEN** the confirmation states that the affected stories will receive new IDs

#### Scenario: Change capability
- **WHEN** stories from two different epics are selected and Feature is set to "Invoices"
- **THEN** after confirming, all selected stories have Feature "Invoices" and their IDs are unchanged

#### Scenario: Clear priority
- **WHEN** a file with a Priority column is opened, a bulk edit is applied and confirmed, and the file is saved
- **THEN** the saved file has no Priority column

#### Scenario: Several fields at once
- **WHEN** Epic "Billing" and Feature "Invoices" are both set and confirmed
- **THEN** both are applied to every selected story

#### Scenario: Nothing to apply
- **WHEN** stories are selected but the Epic and Feature fields are empty
- **THEN** the Apply button is disabled

#### Scenario: Confirmation
- **WHEN** the user clicks Apply with 12 stories selected and Epic set to "Billing"
- **THEN** a confirmation states that Epic will be set to "Billing" on 12 stories

#### Scenario: Cancelled
- **WHEN** the user cancels the confirmation
- **THEN** no story changes and nothing is saved

#### Scenario: Saved
- **WHEN** a bulk edit is confirmed
- **THEN** the save status shows saving and then saved, and the CSV contains the new values

#### Scenario: No selection
- **WHEN** no story is selected
- **THEN** the bulk edit bar is not shown

#### Scenario: Frozen stories skipped
- **WHEN** 5 stories are shown, 2 are frozen, and the user ticks select-all, sets Epic to "Billing" and confirms
- **THEN** the 3 unfrozen stories get Epic "Billing" and the frozen ones are unchanged

#### Scenario: Only frozen stories selected
- **WHEN** every story shown is frozen and the user ticks the header checkbox
- **THEN** no story is selected and the bulk edit bar is not shown

### Requirement: Story CSV format
Each story SHALL be stored as one row with exactly these columns: `ID, Epic, Feature, Title, User Story, Sprint points, Depends On, User Acceptance Criteria, Notes, Frozen, Clarifications`.

- `ID` SHALL hold the story ID, or be empty when the story has none.
- `Title` SHALL hold the title of the user story.
- `User Story` SHALL hold one sentence in the form `As <as>, I want <i want>, so that <so that>`.
- `Depends On` SHALL hold the IDs of the stories this story depends on, separated by semicolons, or be empty.
- `User Acceptance Criteria` SHALL hold one line per criterion, lines separated by a line break within the cell, each in the form `AC<n>: Given <given>, when <when>, then <then>`, where `<n>` is the criterion's position starting at 1.
- `Frozen` SHALL hold `Yes` for a frozen story and be empty otherwise. Any other value SHALL be read as unfrozen.
- `Clarifications` SHALL hold the story's question and answer pairs in the form defined by the `story-clarifications` capability, or be empty.

Values containing commas, quotes or line breaks SHALL be correctly quoted so the file round-trips and opens correctly in Excel. A file that lacks the `ID`, `Depends On`, `Title`, `Frozen` or `Clarifications` column SHALL be accepted and the columns added to it when it is saved. An older `Locked` column and an older `Priority` column SHALL be ignored on load, never read as a value, and SHALL NOT be written when the file is saved. The tool SHALL NOT translate other older column names: a `Capability` column SHALL be treated as an unknown column and kept unchanged.

#### Scenario: Story sentence saved
- **WHEN** the user enters As "a team lead", I want "to export a backlog", so that "I can share it"
- **THEN** the `User Story` cell contains `As a team lead, I want to export a backlog, so that I can share it`

#### Scenario: Multiple criteria in one cell
- **WHEN** a story has two criteria
- **THEN** the `User Acceptance Criteria` cell contains two lines beginning `AC1: Given ` and `AC2: Given `, separated by a line break

#### Scenario: Round trip
- **WHEN** a story containing commas, quotes and a line break in its text is saved and the file is reloaded
- **THEN** every field is identical to what was entered

#### Scenario: Story with no criteria
- **WHEN** a story has no criteria text
- **THEN** its `User Acceptance Criteria` cell is empty

#### Scenario: ID and dependencies saved
- **WHEN** story `B1-IAM-0003` depends on `B1-IAM-0001` and `B1-DD-0002`
- **THEN** its row has `B1-IAM-0003` in `ID` and `B1-IAM-0001;B1-DD-0002` in `Depends On`

#### Scenario: Columns added on save
- **WHEN** a file without `ID`, `Depends On`, `Title`, `Frozen` and `Clarifications` columns is opened and saved
- **THEN** the saved file has all five columns and every other column keeps its values

#### Scenario: Title and feature saved
- **WHEN** a story has Feature "Authentication" and Title "Local Login"
- **THEN** its row has `Authentication` in `Feature` and `Local Login` in `Title`

#### Scenario: Old column names are not translated
- **WHEN** a file with a `Capability` column is opened and saved
- **THEN** the `Capability` column and its values are saved unchanged and no value is copied into `Feature` or `Title`

#### Scenario: Old Locked column is dropped
- **WHEN** a file with a `Locked` column holding `Yes` on a story is opened and saved
- **THEN** the story is not frozen, the saved file has no `Locked` column, and every other column keeps its values

#### Scenario: Old Priority column is dropped
- **WHEN** a file with a `Priority` column holding `High` on a story is opened and saved
- **THEN** the saved file has no `Priority` column, the story's other columns keep their values, and no Priority is shown anywhere

#### Scenario: Frozen saved and reloaded
- **WHEN** a frozen story is saved and the file is reloaded
- **THEN** the story is still frozen

#### Scenario: Clarifications saved
- **WHEN** a story with a question and its answer is saved and the file is reloaded
- **THEN** the `Clarifications` cell holds `Q1: ...` and `A1: ...` lines and the story shows the same pair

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
