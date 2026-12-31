# Spec Delta

## ADDED Requirements

### Requirement: A criterion with nothing to draw is marked no-screen
The index SHALL record a criterion that has nothing to draw as a row whose `Kind` is `no-screen` and whose `Artboards` cell is empty. A `no-screen` row that names an artboard SHALL be refused on read and on write, with its row and column named. A file that holds only `main` and `failure` rows SHALL stay valid.

#### Scenario: Audit record
- **WHEN** a story's second criterion says only that an audit record is saved, and the user confirmed the mark
- **THEN** its row has `Kind` `no-screen` and an empty `Artboards` cell

#### Scenario: Marked row with an artboard
- **WHEN** `design-index.csv` has a `no-screen` row that names an artboard
- **THEN** the file cannot be read, and the message names the row and the `Artboards` column

#### Scenario: File from before the mark
- **WHEN** a file holds only `main` and `failure` rows
- **THEN** it reads and writes as before

### Requirement: The no-screen mark is confirmed by the user
The skill SHALL propose the mark for a criterion whose outcome the user cannot see on a screen, with the reason, and SHALL save it only after the user confirms. It SHALL NOT propose it because a screen is missing or hard to draw. When every criterion of a story would be marked, it SHALL name the "No design needed" box of the portal's Editor instead.

#### Scenario: Design run proposes a mark
- **WHEN** a full design run covers a story with a criterion that only says an audit record is saved
- **THEN** the skill proposes the mark before anything is drawn, and after the user confirms it the designer draws nothing for that criterion

#### Scenario: User refuses the mark
- **WHEN** the user says that the criterion needs a screen
- **THEN** the criterion goes to the designer like any other

#### Scenario: Whole story has nothing to draw
- **WHEN** every criterion of a story has nothing to draw
- **THEN** the skill names the "No design needed" box and writes no row for the story

### Requirement: A no-screen mark holds while the text is unchanged
The skill SHALL keep a confirmed mark without asking again while the criterion's text is unchanged. When the text changed, the skill SHALL show the mark with the old and the new text and ask the user to confirm it again.

#### Scenario: Second design run
- **WHEN** design runs again on a story whose marked criterion is unchanged
- **THEN** the mark is kept and not asked about

#### Scenario: Marked criterion reworded
- **WHEN** a marked criterion now says that a message is shown
- **THEN** update mode shows both texts and asks whether the criterion still has nothing to draw

### Requirement: Update mode sets the mark without a design run
Update mode SHALL be able to set or remove the mark on a row whose text matches the backlog, also when no story changed, and SHALL offer it for the gaps the checker reports. It SHALL be able to do so for a frozen story, because the mark changes the index and not the story. Removing a mark SHALL leave the row without artboards, as a gap that a design run must draw.

#### Scenario: Existing false gap
- **WHEN** the checker reports no artboard for a criterion that has nothing to draw and no story changed
- **THEN** update mode offers the mark, and on a yes the checker no longer reports the gap and the canvas is unchanged

#### Scenario: Frozen story
- **WHEN** the criterion belongs to a frozen story whose text matches its rows
- **THEN** update mode can set the mark, and `user-stories.csv` is unchanged

### Requirement: The checker counts a no-screen criterion as covered
The checker SHALL report no coverage gap for a `no-screen` criterion. It SHALL still report its story as changed when the criterion's text or the story's title differs from the backlog.

#### Scenario: Only no-screen rows lack artboards
- **WHEN** every row of a story names its artboards except one `no-screen` row
- **THEN** the checker reports no gap for the story

#### Scenario: Failure criterion marked
- **WHEN** a failure case with nothing to draw is marked `no-screen`
- **THEN** the checker does not ask for an error-state artboard

### Requirement: The writer drops the rows of a deleted story
When the index writer is given a story that is no longer in the backlog, with no criteria, it SHALL drop the rows the file holds for that story instead of refusing the request.

#### Scenario: Story deleted after its design
- **WHEN** the writer is given the ID of a deleted story with an empty criteria list, and the file holds two rows for it
- **THEN** it drops the two rows and leaves the rows of every other story as they are

## MODIFIED Requirements

### Requirement: Design reviews its artboards after publishing
After the user checkpoint, the skill SHALL review the artboards through the shared design loop's review rounds. In each round it SHALL also run its index checker, and report as a design problem every criterion with no artboard and every failure criterion with no error-state artboard, except a criterion marked `no-screen`. The UX reviewer's brief SHALL carry the criteria, so it checks each flow against them.

#### Scenario: Criterion with no artboard
- **WHEN** the review finds a criterion that the index points to no artboard
- **THEN** it reports that criterion as a design problem

#### Scenario: Marked criterion
- **WHEN** the criterion with no artboard is marked `no-screen`
- **THEN** the review reports no problem for it

### Requirement: The index is written only through the design skill's writer
Design SHALL write `design-index.csv` only through a bundled writer that checks the rows, writes atomically and reads the file back. The writer SHALL refuse a row whose story is not in the backlog, a second row for the same story and criterion, a `Kind` other than `main`, `failure` or `no-screen`, an empty `Criterion`, and a canvas other than a name `designs.json` defines. It SHALL have a check mode that writes nothing.

#### Scenario: Row for an unknown story
- **WHEN** the writer is given a row whose story ID is not in the backlog
- **THEN** it refuses, names the row and writes nothing

#### Scenario: Rows of a deleted story
- **WHEN** the writer is given a story ID that is not in the backlog, with an empty criteria list, and the file holds rows for it
- **THEN** it drops those rows and reports that the story is no longer in the backlog and how many rows were dropped

#### Scenario: Check mode
- **WHEN** the writer runs in check mode
- **THEN** it reports what it would write or refuse and the file is unchanged

#### Scenario: Canvas given as a link
- **WHEN** the writer is given a claude.ai link as the canvas
- **THEN** it refuses, says that the index holds a canvas name that `designs.json` maps to the link, and writes nothing

#### Scenario: No-screen criterion with an artboard
- **WHEN** the writer is given a criterion of kind `no-screen` with an artboard
- **THEN** it refuses, names the criterion and writes nothing

### Requirement: Update mode warns when a criterion needs a screen
When a criterion is new, or its change probably alters what a screen shows, update mode SHALL say so and SHALL NOT invent artboard stems. It SHALL leave the row without artboards, report it as a coverage problem, and name a full design run as the way to draw it. A criterion the user confirms as `no-screen` SHALL NOT be reported as a coverage problem.

#### Scenario: New criterion
- **WHEN** a story gained a criterion that no artboard shows
- **THEN** update mode adds the row with no artboards, reports it as having no artboard, and says a design run must draw the screen

#### Scenario: New criterion with nothing to draw
- **WHEN** a story gained a criterion that has nothing to draw and the user confirms the mark
- **THEN** update mode adds a `no-screen` row and names no design run for it

#### Scenario: Frozen story
- **WHEN** a changed criterion belongs to a frozen story
- **THEN** update mode does not rewrite it and says a change needs a superseding story
