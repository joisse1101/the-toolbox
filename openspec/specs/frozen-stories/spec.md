# frozen-stories Specification

## Purpose
Define the frozen state of a story: a story the plan skill has fixed keeps its ID and is read-only in the portal, so later work can refer to it safely.

## Requirements

### Requirement: A story is frozen or not
Each story SHALL be either frozen or not frozen. The state SHALL be stored in the `Frozen` column of the backlog CSV as `Yes` (frozen) or empty (not frozen), and any other value SHALL be read as not frozen. A story without an ID SHALL NOT be frozen. The `Frozen` column replaces the `Locked` column: a `Locked` column in a file SHALL be ignored, no story SHALL become frozen because of it, and the column SHALL be dropped the next time the file is saved.
#### Scenario: Frozen saved and reloaded
- **WHEN** a frozen story is saved and the file is reloaded
- **THEN** the row has `Yes` in `Frozen` and the story is still frozen

#### Scenario: Old lock is not converted
- **WHEN** a file whose `Locked` column holds `Yes` for three stories is opened and saved
- **THEN** none of the three stories is frozen and the saved file has no `Locked` column

#### Scenario: No ID, no freeze
- **WHEN** a file marks a story with a blank Epic as frozen
- **THEN** the story is read as not frozen

### Requirement: Only the plan skill freezes stories
Only `jois-story-plan` SHALL freeze stories, and the portal SHALL NOT offer any control that freezes or unfreezes a story, an Epic, a Feature or a selection. Freezing SHALL happen only after the user has confirmed a slice, with the same yes/no that the skill asks before it writes the slice, and after the slice has been verified with no critical finding open, and SHALL cover every ready story that slice covers. The skill SHALL freeze through its own validated writer. The writer SHALL refuse a story that has no ID, a story whose ID does not begin with the backlog's initials (an ID the portal has not yet rewritten) and a story that is not ready, and SHALL leave a story that is already frozen as it is, so freezing the same story twice leaves the same result as freezing it once. It SHALL change only the `Frozen` flag of the stories it names: no other field, row, column or ID SHALL change. It SHALL write atomically, and the skill SHALL read the backlog back in the same turn and call the stories frozen only when the read-back matches. A frozen story SHALL NOT be unfrozen by any way the system offers. A freeze made by mistake SHALL be undone only by editing the CSV by hand, and the project's wiki SHALL say so.

#### Scenario: Freeze after the confirm
- **WHEN** the user confirms a slice that covers three ready stories with IDs and verify leaves no critical finding open
- **THEN** after the slice is written and verified the three stories have `Yes` in `Frozen`, and no other cell of the backlog changed

#### Scenario: Nothing frozen before the yes
- **WHEN** the user has not answered the yes/no
- **THEN** no story is frozen

#### Scenario: Nothing frozen while a critical finding is open
- **WHEN** the user confirmed the slice and verify still reports a critical finding
- **THEN** no story is frozen

#### Scenario: Story with no ID
- **WHEN** a slice covers a story that has no ID
- **THEN** the writer refuses that story, it stays not frozen, and the skill tells the user which story it could not freeze and why

#### Scenario: ID without the backlog's initials
- **WHEN** a slice covers a story whose ID is `IAM-0003` and the backlog's initials are `B1`
- **THEN** the writer refuses that story, it stays not frozen, and the skill tells the user to open the backlog in the portal first so its IDs are rewritten

#### Scenario: Story with an open clarification
- **WHEN** a request names a story that has an open clarification
- **THEN** the writer refuses that story, it stays not frozen, and the skill tells the user to resolve the question first

#### Scenario: Already frozen
- **WHEN** a slice covers a story that is already frozen
- **THEN** the story is left as it is and the file is otherwise unchanged

#### Scenario: Freezing twice
- **WHEN** the same freeze is run again after it succeeded
- **THEN** the backlog is unchanged

#### Scenario: Portal cannot freeze or unfreeze
- **WHEN** a story is open in the Editor tab or selected in the Stories tab
- **THEN** there is no control that freezes it or unfreezes it

### Requirement: A frozen story keeps its ID
A frozen story SHALL keep its ID for good: recomputing the IDs of a backlog, whether it follows an add, a delete, a reorder, a move, a renumber or a load, SHALL NOT change it, and a change of the backlog's initials SHALL NOT change it. The number of a frozen story SHALL NOT be given to another story, so numbers may have gaps. A frozen story SHALL NOT be deleted by any way the system offers. The prefix of the Epic of a frozen story SHALL be fixed from the Epic's first frozen story and SHALL stay reserved for that Epic, so no two stories in a backlog ever share an ID. The ID of a frozen story that the file holds in a form the system cannot keep (for example one that repeats another story's ID) SHALL be shown as a problem and left as it is.

#### Scenario: Reorder around a frozen story
- **WHEN** `B1-IAM-0002` is frozen and the stories above it are deleted and reordered
- **THEN** it is still `B1-IAM-0002`, and the stories that are not frozen take the lowest free numbers around it

#### Scenario: Number not reused
- **WHEN** `B1-IAM-0003` is frozen and a new story is added to the same Epic
- **THEN** the new story does not take the number 3

#### Scenario: Cannot be deleted
- **WHEN** the user tries to delete a frozen story by any control the portal offers
- **THEN** the story is not deleted and the user is told it is frozen

#### Scenario: Epic prefix fixed
- **WHEN** the Epic "Identity & Access Management" has a frozen story with the prefix `IAM`
- **THEN** every story of that Epic uses the prefix `IAM`, and a later Epic with the same initials gets another prefix

### Requirement: A frozen story is read-only
In the portal, every field of a frozen story SHALL be read-only: Epic, Feature, Title, User Story, Sprint points, Depends On, User Acceptance Criteria, Notes and Clarifications. A frozen story SHALL be marked as frozen in the story list and in the Stories tab, and its form SHALL say that it is frozen and read-only. It SHALL NOT be draggable, SHALL NOT be moved to Proposed, SHALL NOT be deleted and SHALL NOT be migrated to another backlog. Its tick box in the Stories tab SHALL be disabled, so a bulk edit, a bulk delete and a migration never reach it. A review suggestion for a frozen story SHALL be shown without an enabled Apply. Another story MAY still list a frozen story in its own `Depends On`, because that edits the other story. A frozen story SHALL still be shown, opened in the Editor, searched and read like any other.

#### Scenario: Fields are read-only
- **WHEN** a frozen story is open in the Editor tab
- **THEN** the form says it is frozen and none of its fields can be edited

#### Scenario: Not draggable
- **WHEN** the user tries to drag a frozen story
- **THEN** it does not move

#### Scenario: Cannot be ticked
- **WHEN** a frozen story is shown in the Stories tab
- **THEN** its tick box is disabled, and its hint says a frozen story cannot be changed in bulk

#### Scenario: Bulk edit skips it
- **WHEN** five stories are shown, two of them frozen, and the user ticks select-all and applies an Epic
- **THEN** only the three stories that are not frozen are ticked and get the Epic, and the two frozen ones are unchanged

#### Scenario: Depended on by another story
- **WHEN** the user adds a frozen story to the Depends On of a story that is not frozen
- **THEN** the dependency is saved and the frozen story is unchanged

### Requirement: Frozen stories are reference only
The story skills SHALL treat a frozen story as reference only: `jois-story-review` SHALL NOT review it and SHALL use it as context for the stories it reviews, and no story skill SHALL write a suggestion or a change that edits a frozen story's text. A change to a frozen story SHALL be made by a new story that supersedes it, drafted through `jois-story-propose` under the `story-contradiction-rule` capability. The frozen story stays frozen and unchanged, and the supersession is recorded only on the new story.

#### Scenario: Review skips a frozen story
- **WHEN** a backlog has 40 stories and 28 are frozen
- **THEN** the review is run for the 12 stories that are not frozen, and the frozen ones are used only as context

#### Scenario: Edit asked for a frozen story
- **WHEN** the user asks a story skill to change the Title of a frozen story
- **THEN** the skill says the story is frozen and that a change needs a superseding story, offers to draft one through `jois-story-propose`, and writes no row for the edit

#### Scenario: Superseding story drafted
- **WHEN** the user agrees to a superseding story for the frozen story `B1-IAM-0003`
- **THEN** the draft is a new story whose Notes carry `Supersedes: B1-IAM-0003 <Title>`, and `B1-IAM-0003` is still frozen and unchanged

### Requirement: A proposed story is never frozen
A story in the proposals SHALL NOT be frozen, and a proposed story SHALL NOT carry the `Frozen` flag. A story accepted into the backlog SHALL be not frozen. A story that is frozen SHALL NOT be moved to Proposed.

#### Scenario: Accepted story
- **WHEN** a proposed story is accepted into the backlog
- **THEN** it is not frozen

#### Scenario: Proposals file
- **WHEN** a proposals file is read or saved
- **THEN** no proposed story is frozen

### Requirement: Only a ready story is frozen
A story SHALL be **ready** when it has no open clarification (a `Q<n>:` whose `A<n>:` is empty, as `story-clarifications` defines). The freeze writer SHALL refuse a story that is not ready, leave it not frozen, and name its open questions in its reply, as it does for a story with no ID. It SHALL still freeze the other stories of the same request. A story with no pairs, or with every answer filled in, is ready.

#### Scenario: Open question refuses the freeze
- **WHEN** the writer is asked to freeze two stories with finished designs and one has a clarification with an empty answer
- **THEN** the other story is frozen, the first stays not frozen, and the reply names the first story and its open question

#### Scenario: Cleared story freezes
- **WHEN** the writer is asked to freeze a story whose every clarification is answered and whose design is finished
- **THEN** the story is frozen

#### Scenario: Check run reports the same refusal
- **WHEN** the writer is run with `--check` on a story with an open clarification
- **THEN** it reports the refusal and writes nothing

### Requirement: A frozen story is built in full by its slice
A story SHALL be frozen only by a slice that covers every acceptance criterion of that story, so that "frozen" means the story is fixed and the slice builds all of it. A part of a story that a slice does not build SHALL be split into a new story that is not frozen, before the freeze, as `plan-stories-skill` describes. A story found too big after it is frozen SHALL be changed only by a superseding story, as "Frozen stories are reference only" says.

#### Scenario: Slice builds the whole story
- **WHEN** a slice has a task for every acceptance criterion of a ready story and the user confirms it
- **THEN** the story is frozen

#### Scenario: Part of a story left for later
- **WHEN** a slice would build two of a story's three acceptance criteria
- **THEN** the story is not frozen by that slice until the third criterion is split into a story of its own

### Requirement: Only a story with a finished design is frozen
The freeze writer SHALL freeze a story only when it is marked as needing no design, or when its rows in `design-index.csv` match its title and criteria and hold no design gap. A design gap is a criterion with no artboard, or a failure criterion with no error-state artboard, that is not marked `no-screen`. The writer SHALL refuse any other story, leave it not frozen, and still freeze the other stories of the request.

#### Scenario: Criterion with no artboard
- **WHEN** the writer is asked to freeze two ready stories and one has a criterion with no artboard
- **THEN** the other story is frozen and the first stays not frozen

#### Scenario: Story with no design
- **WHEN** the writer is asked to freeze an unmarked story that has no row in the design index, or the backlog has no design index
- **THEN** it refuses the story

#### Scenario: Story changed after its design
- **WHEN** a criterion of the story was reworded after its rows were written
- **THEN** the writer refuses the story

#### Scenario: Story marked as needing no design
- **WHEN** a ready story is marked as needing no design and has no rows
- **THEN** the writer freezes it

#### Scenario: No-screen criterion
- **WHEN** the only criterion of a ready story without an artboard is marked `no-screen`
- **THEN** the writer freezes the story

### Requirement: A design refusal names every reason
When the writer refuses a story for its design, its reply SHALL name the story, each criterion with a gap and what that criterion lacks, or say that the story has no design or changed after it. A check run SHALL report the same refusals and write nothing.

#### Scenario: Two gaps in one story
- **WHEN** a story has a criterion with no artboard and a failure criterion with no error-state artboard
- **THEN** the reply names both criteria, each with what it lacks

#### Scenario: Check run
- **WHEN** the writer is run with `--check` on a story with a design gap
- **THEN** it reports the refusal and the backlog is unchanged

### Requirement: An unreadable design index stops the freeze
When `design-index.csv` cannot be read and the request names a story whose design must be checked, the writer SHALL freeze nothing and SHALL name the file and the reason.

#### Scenario: Damaged row
- **WHEN** the design index has a row that cannot be parsed and the request names an unmarked story that is not frozen
- **THEN** the writer names the file and the row, and no story is frozen

#### Scenario: Only marked stories
- **WHEN** the design index cannot be parsed and every story of the request is marked as needing no design
- **THEN** the stories are frozen
