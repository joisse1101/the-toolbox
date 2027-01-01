# story-status Specification

## Purpose

Shows how far each story of a backlog has got, from not started to built, so that the user can see and filter what to work on next in the Stories tab.

## Requirements

### Requirement: Each story has one status
The Status column of the Stories tab SHALL show for each story the first status that applies, in this order: Built, Planned, No design needed, Design in progress, Design complete, Not started. The cell SHALL show the status as a word with an icon of its own, so that colour is never the only sign. No status SHALL use a danger colour. A frozen story SHALL keep its snowflake.

#### Scenario: Frozen story that needs no design
- **WHEN** a frozen story is also marked as needing no design and its slice is not archived
- **THEN** its Status cell reads "Planned" and its ID keeps the snowflake

#### Scenario: Story with nothing yet
- **WHEN** a story is not frozen, is not marked and has no row in the design index
- **THEN** its Status cell reads "Not started" in a muted colour

#### Scenario: Story without an ID
- **WHEN** a story has a blank Epic, so it has no ID, and is not marked
- **THEN** its Status cell reads "Not started"

#### Scenario: Ready statuses share a colour
- **WHEN** the table shows a story that is Design complete, one that is No design needed and one that is Planned
- **THEN** the three have the same colour and three different icons

### Requirement: Design statuses come from the design index
A story that is neither frozen nor marked SHALL read Design in progress when its title or criteria differ from its rows in `design-index.csv`, or when a criterion has no artboard or a failure criterion has no error-state artboard. It SHALL read Design complete when its rows match and no artboard is missing. A story marked as needing no design SHALL read No design needed, whatever its rows hold. The viewer SHALL NOT write `design-index.csv`.

#### Scenario: Designed story
- **WHEN** a story's title and criteria match its rows, every row names an artboard and each failure criterion names one whose name holds `error`
- **THEN** its Status cell reads "Design complete"

#### Scenario: Criterion with nothing to draw
- **WHEN** a story's rows match, one row is of kind `no-screen` with an empty Artboards cell and every other row names its artboards
- **THEN** its Status cell reads "Design complete"

#### Scenario: Criterion reworded in the Editor
- **WHEN** the user rewords a criterion of a designed story in the Editor tab and switches to the Stories tab
- **THEN** its Status cell reads "Design in progress", before the backlog is saved

#### Scenario: Story retitled after design
- **WHEN** a story's title differs from the title its rows hold
- **THEN** its Status cell reads "Design in progress"

#### Scenario: Criterion without an artboard
- **WHEN** a story's rows match its criteria and one `main` or `failure` row has an empty Artboards cell
- **THEN** its Status cell reads "Design in progress"

#### Scenario: Failure criterion without an error screen
- **WHEN** a story's rows match and its failure criterion names no artboard whose name holds `error`
- **THEN** its Status cell reads "Design in progress"

#### Scenario: Mark wins over rows
- **WHEN** a marked story that is not frozen has rows that no longer match it
- **THEN** its Status cell reads "No design needed"

#### Scenario: Index left unchanged
- **WHEN** the Stories tab shows the statuses and the user edits a story
- **THEN** `design-index.csv` is not written

### Requirement: Planned and Built come from the freeze and the archived slices
A frozen story SHALL read Built when a finished slice of its backlog lists it by ID and title and no other slice of the backlog lists it, and Planned otherwise. A slice SHALL count as finished when its folder holds `ARCHIVED.md` and no `tasks.md`, in `slices/<slice>/` or `slices/archived/<slice>/`. A story that is not frozen SHALL never read Planned or Built.

#### Scenario: Slice archived
- **WHEN** `slices/archived/streaks/` holds `ARCHIVED.md` and a `source.json` that lists a frozen story
- **THEN** the story's Status cell reads "Built"

#### Scenario: Slice archived but not moved
- **WHEN** `slices/streaks/` holds only `ARCHIVED.md` and a `source.json` that lists a frozen story
- **THEN** the story's Status cell reads "Built"

#### Scenario: Slice not archived
- **WHEN** a frozen story is listed only by a slice with no `ARCHIVED.md`
- **THEN** its Status cell reads "Planned"

#### Scenario: Archived slice opened again
- **WHEN** an archived slice was restored or planned again, so its folder holds `ARCHIVED.md` and `tasks.md`
- **THEN** its stories read "Planned"

#### Scenario: Built story planned in another slice
- **WHEN** a frozen story is listed by a finished slice and by a slice that is not finished
- **THEN** its Status cell reads "Planned"

#### Scenario: ID that names another story
- **WHEN** a finished slice lists an ID whose title differs from the title of the frozen story with that ID
- **THEN** the story reads "Planned"

### Requirement: The viewer only reads slices
The server SHALL answer which stories the finished slices of one backlog list, and SHALL NOT let a client read, write or name any file of a slice. The answer SHALL change nothing on disk.

#### Scenario: Backlog with no slices
- **WHEN** the built stories are asked for a backlog that has no `slices` folder
- **THEN** the answer lists no story and names no problem

#### Scenario: Unknown or unsafe backlog name
- **WHEN** the built stories are asked for a backlog that does not exist, or for a name that holds a path separator
- **THEN** the request is refused and nothing is read outside the data folder

#### Scenario: Write attempt
- **WHEN** a client sends a write to the same address
- **THEN** the request is refused and no file changes

### Requirement: Status tooltip
A Status cell that is not blank SHALL have a tooltip that says what the status means and names the next step: design with `jois-story-design` or tick "No design needed" when it has no screens for Not started, `jois-story-design` for Design in progress, `jois-story-plan` for Design complete and No design needed, `/jois-code:apply` for Planned, and nothing left to do for Built. It SHALL show on hover and on keyboard focus, and SHALL stay inside the window.

#### Scenario: Story without a design
- **WHEN** the user hovers a Not started cell
- **THEN** the tooltip names `jois-story-design` and the "No design needed" tick, and does not offer `jois-story-plan`

#### Scenario: Story changed after design
- **WHEN** the user hovers a Design in progress cell of a story that was retitled and has one reworded criterion
- **THEN** the tooltip gives the old title, the criterion's old text as removed and its new text as added, and names `jois-story-design`

#### Scenario: Design with gaps
- **WHEN** the user hovers a Design in progress cell of an unchanged story whose failure criterion has no error-state artboard
- **THEN** the tooltip names that criterion and `jois-story-design`

#### Scenario: Changed story that also has gaps
- **WHEN** a story changed after its design and one of its rows has no artboard
- **THEN** the tooltip says what changed and does not list the gaps

#### Scenario: Planned story
- **WHEN** the user moves keyboard focus to a Planned cell
- **THEN** the tooltip says the story is planned and frozen, and names `/jois-code:apply`

#### Scenario: Built story
- **WHEN** the user hovers a Built cell
- **THEN** the tooltip says the slice is archived and there is nothing left to do

#### Scenario: Cell near the bottom of the window
- **WHEN** a tooltip does not fit below its cell
- **THEN** it opens above the cell and is not cut off by the table

### Requirement: Filter by status
The Stories tab SHALL have a Status filter beside Epic and Feature: a button that opens a list of the six statuses with tick boxes, in the order Not started, Design in progress, Design complete, No design needed, Planned, Built. The table SHALL show the stories whose status is ticked, and every story when none is ticked. The filter SHALL combine with the search and the other filters, and the count and the clear button SHALL cover it. It SHALL NOT be saved.

#### Scenario: What is ready to plan
- **WHEN** the user ticks Design complete and No design needed
- **THEN** the table shows only stories with one of the two statuses, and the count reads how many of all stories they are

#### Scenario: Combined with Epic
- **WHEN** an Epic is chosen and Planned is ticked
- **THEN** only the Planned stories of that Epic are shown

#### Scenario: Button text
- **WHEN** no status is ticked, then two, then three
- **THEN** the button reads "All", then the two names, then "3 statuses"

#### Scenario: Clear the filters
- **WHEN** Status and Epic are both set and the user presses the clear button
- **THEN** both are cleared and every story that matches the search is shown

#### Scenario: Nothing matches
- **WHEN** the filters match no story of a backlog that has stories
- **THEN** the tab says "No story matches" and offers to clear the filters

#### Scenario: Reload
- **WHEN** the user ticks a status and reloads the page
- **THEN** no status is ticked

### Requirement: Closing the status list
The open status list SHALL close on Escape, on a click outside it and when keyboard focus leaves it, and SHALL stay open while the user ticks boxes or moves the pointer over the table. Escape SHALL return focus to the button. The button SHALL tell assistive technology whether the list is open.

#### Scenario: Tick two statuses
- **WHEN** the user opens the list and ticks two boxes one after the other
- **THEN** the list stays open and the table follows each tick

#### Scenario: Click elsewhere
- **WHEN** the list is open and the user clicks outside it
- **THEN** the list closes and the ticks stay

#### Scenario: Escape
- **WHEN** the list is open with focus on a tick box and the user presses Escape
- **THEN** the list closes and focus is on the Status button

### Requirement: Sort by status
Clicking the Status header SHALL sort the table like the other columns: ascending, then descending, then back to backlog order. Ascending order SHALL be the order of the filter list. Blank cells SHALL be last in either direction, and ties SHALL keep backlog order. The column SHALL have a fixed width that fits its longest status, and no drag handle.

#### Scenario: Sort ascending
- **WHEN** the user clicks the Status header once on a table with stories in every status
- **THEN** the order is Not started, Design in progress, Design complete, No design needed, Planned, Built

#### Scenario: Sort descending with blank cells
- **WHEN** the design index cannot be read and the user clicks the Status header twice
- **THEN** the order is Built, Planned, No design needed, then the stories with a blank cell

### Requirement: Statuses are read again
The design index and the slices SHALL be read when the backlog opens, on Reload and when the browser tab regains focus. A backlog with no `design-index.csv` SHALL show no message about it.

#### Scenario: Design written outside the viewer
- **WHEN** `jois-story-design` writes rows for a Not started story and the user returns to the browser tab
- **THEN** the story's Status cell shows its new status

#### Scenario: Slice archived outside the viewer
- **WHEN** `/jois-code:archive` archives a slice in the data folder the viewer serves and the user returns to the browser tab
- **THEN** the slice's stories read "Built"

#### Scenario: No design index
- **WHEN** the backlog has no `design-index.csv`
- **THEN** each story that is neither frozen nor marked reads "Not started" and there is no message

### Requirement: Design index that cannot be read
When `design-index.csv` cannot be read or parsed, the tab SHALL show one message above the table that names the file and the reason, says that the statuses that come from it are blank and says to fix the file and return to the tab. Built, Planned and No design needed SHALL still show, and every other Status cell SHALL be blank with no tooltip. The rest of the tab SHALL work as usual.

#### Scenario: Row that cannot be parsed
- **WHEN** `design-index.csv` has a row with Kind `other`
- **THEN** the message names the file and the row, a frozen story and a marked story keep their status, and an unmarked story that is not frozen has a blank cell

#### Scenario: Statuses the filter cannot know
- **WHEN** the message shows and the user opens the Status filter
- **THEN** Not started, Design in progress and Design complete are disabled, and a line in the list says they are unavailable until `design-index.csv` can be read

#### Scenario: Unknown status already ticked
- **WHEN** only Design complete is ticked and the file becomes unreadable
- **THEN** that tick is ignored, so every story is shown, and it applies again once the file can be read

### Requirement: Slices that cannot be read
When the slices, or the `source.json` of a finished slice, cannot be read, the tab SHALL show one message above the table that names what could not be read and says that some built stories may show as Planned. The statuses that can be known SHALL still show.

#### Scenario: Damaged record
- **WHEN** one of two finished slices has a `source.json` that is not valid JSON
- **THEN** the stories of the other slice read "Built", those of the damaged one read "Planned", and the message names the damaged slice

### Requirement: A no-screen criterion is not a design gap
A row of kind `no-screen` SHALL NOT count as missing an artboard or an error-state artboard, in the status and in its tooltip.

#### Scenario: Only the no-screen row has no artboard
- **WHEN** a story has one gap in a `main` row and one `no-screen` row with an empty Artboards cell
- **THEN** the tooltip lists the `main` criterion only

### Requirement: A Planned story with design gaps carries a warning
A Planned story whose design rows hold a gap SHALL keep the status Planned and SHALL show a warning beside it, as an icon with a text for screen readers, so that colour is not its only sign. A Built story, a story marked as needing no design and a story with no design rows SHALL show no warning. The warning SHALL NOT change the Status filter or the sort order.

#### Scenario: Frozen with a gap
- **WHEN** a frozen story whose slice is not archived has a criterion with no artboard
- **THEN** its Status cell reads "Planned" with the warning

#### Scenario: Built story with a gap
- **WHEN** the slice of that story is archived
- **THEN** its Status cell reads "Built" with no warning

#### Scenario: Frozen story with no rows
- **WHEN** a frozen story has no row in the design index
- **THEN** its Status cell reads "Planned" with no warning

#### Scenario: Filter by Planned
- **WHEN** the user ticks only Planned in the Status filter
- **THEN** Planned stories with and without the warning are shown

#### Scenario: Design index cannot be read
- **WHEN** `design-index.csv` cannot be read
- **THEN** a Planned story shows no warning, beside the message that names the file

### Requirement: The warning's tooltip lists the gaps
The tooltip of a Planned story with the warning SHALL list the criteria without an artboard and the failure criteria without an error-state artboard, as the Design in progress tooltip does. Its next step SHALL name `jois-story-design` to fill the gaps before `/jois-code:apply`.

#### Scenario: Hover on the warning
- **WHEN** the user hovers a Planned cell with the warning
- **THEN** the tooltip says the story is planned and frozen, lists the criteria with a gap, and names `jois-story-design` and `/jois-code:apply`
