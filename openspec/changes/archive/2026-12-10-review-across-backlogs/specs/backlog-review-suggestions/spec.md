## ADDED Requirements

### Requirement: Move suggestions
A review row SHALL be able to suggest moving a whole story to another backlog of the same data folder: `Field` = `Backlog`, `Action` = `move`, `Story ID` = the story's ID, `Suggested` = the target backlog's name and `Confidence` = `confirm`. The writer SHALL fill `Current` with the reviewed backlog's name. A move row SHALL take no Group. The writer SHALL reject a move row whose target is not a backlog of the data folder, is the reviewed backlog itself, or whose story also has another finding in the same input. Apply SHALL move the story to the named backlog by the migration of `story-migration`, and the row SHALL then be `applied`. The row SHALL be stale when the story or the target backlog no longer exists. Accept all SHALL leave a move row open, because it needs a check.

#### Scenario: Move written
- **WHEN** the review of `core` sends a `move` row for `B1-BIL-0003` with `suggested` `payments`
- **THEN** the review file of `core` holds the row with `Current` `core`, `Suggested` `payments` and `Confidence` `confirm`, and no other file changes

#### Scenario: Unknown target
- **WHEN** a `move` row names `billing`, which is not a backlog of the data folder, or names `core` while `core` is reviewed
- **THEN** the batch is rejected naming the target, and nothing is written

#### Scenario: Move with another finding on the same story
- **WHEN** the input holds a `move` row and a Title `replace` row for the same story
- **THEN** the batch is rejected, saying a moved story takes no other suggestion in the same review

#### Scenario: Apply a move
- **WHEN** the user applies the `move` row of `B1-BIL-0003` to `payments`
- **THEN** the story leaves `core` and joins `payments` with a `payments` ID, exactly as Migrate would place and renumber it, and the row is `applied` in the review file of `core`

#### Scenario: Target gone
- **WHEN** the backlog `payments` was renamed after the review
- **THEN** the move row is stale and offers Dismiss only

### Requirement: Delete suggestions
A review row SHALL be able to suggest deleting a whole story: `Field` = `Story`, `Action` = `delete`, `Story ID` = the story's ID, an empty `Suggested`, and `Confidence` = `confirm`. The writer SHALL reject a delete row with any other Confidence, with a non-empty `Suggested`, with a Group, or whose story also has another finding in the same input. The writer SHALL fill `Current` with the story's Title. Apply SHALL delete the story through the viewer's existing delete, with the same confirmation and the same follow-up of links in this and every other backlog, and the row SHALL then be `applied`. Accept all SHALL leave a delete row open.

#### Scenario: Delete written
- **WHEN** the review sends a `delete` row for `B1-IAM-0007` with Confidence `confirm`
- **THEN** the review file holds the row with `Current` = the story's Title and an empty `Suggested`

#### Scenario: Delete must be confirmed
- **WHEN** a `delete` row has Confidence `ready`
- **THEN** the batch is rejected, saying a delete is always `confirm`, and nothing is written

#### Scenario: Apply a delete
- **WHEN** the user applies the `delete` row of `B1-IAM-0007` and confirms the delete
- **THEN** the story is gone from the backlog, links to it in other backlogs are handled as a manual delete handles them, and the row is `applied`

#### Scenario: Accept all skips it
- **WHEN** the user presses Accept all on the area of an open delete row
- **THEN** the story is not deleted and the row stays open

### Requirement: Move and delete rows on a frozen story
The writer SHALL reject a `move` or `delete` row for a frozen story, naming the story and saying it is frozen, and SHALL write nothing. The objection SHALL stay in the report, as for any finding on a frozen story. A move or delete row that names a story frozen after it was written SHALL show as held back and SHALL NOT be applied.

#### Scenario: Move of a frozen story refused
- **WHEN** a `move` row names the frozen story `B1-IAM-0004`
- **THEN** the batch is rejected naming `B1-IAM-0004` as frozen and nothing is written

#### Scenario: Delete of a frozen story refused
- **WHEN** a `delete` row names the frozen story `B1-IAM-0004`
- **THEN** the batch is rejected naming `B1-IAM-0004` as frozen and nothing is written

#### Scenario: Frozen after the review
- **WHEN** a story with an open `delete` row is frozen afterwards
- **THEN** the row shows as frozen, Apply is not offered, and the story is never deleted by it

### Requirement: A split's new story in another backlog
A split group MAY create a new story directly in another backlog of the data folder: one `add-story` row of that `NEW-<n>` with `Field` = `Backlog` and `Suggested` = the target backlog's name. The writer SHALL reject a `Backlog` row whose target is not a backlog of the data folder or is the reviewed backlog, and more than one `Backlog` row per new story. Apply of the group SHALL narrow the original story, create each new story without a `Backlog` row in the reviewed backlog as before, and create each new story with a `Backlog` row in its target, placed and numbered as a migrated story is placed in the target (after the last story of its Epic, with the target's initials). A `Depends On` row of the group that names such a new story SHALL become a link to its new ID in the target. The group SHALL be applied as one unit: when the target cannot be written, nothing of the group SHALL be applied.

#### Scenario: New story created in the target
- **WHEN** the user applies a split of `B1-IAM-0005` whose group holds `NEW-1` with a `Backlog` row `payments` and Epic "Billing"
- **THEN** `B1-IAM-0005` is narrowed in `core`, `payments` gains the new story after its last "Billing" story with a `payments` ID, and `core` gains no new story

#### Scenario: Link to the new story
- **WHEN** the same group holds a `Depends On` `add` row from `B1-IAM-0005` to `NEW-1`
- **THEN** after Apply `B1-IAM-0005` depends on the new story's ID in `payments`

#### Scenario: Target cannot be written
- **WHEN** writing `payments` fails while the group is applied
- **THEN** `B1-IAM-0005` is not narrowed, no story is created and the rows stay open

### Requirement: Depends On a story of another backlog
The writer SHALL accept a `Depends On` `add` row whose `Suggested` names a story of another backlog of the same data folder, checked against that story's Title when `targetTitle` is given or required, as it checks a story of the reviewed backlog. It SHALL still reject an `add` row whose entry no story in the data folder holds. Apply SHALL add the link as a manual edit adds a link to another backlog's story (see `cross-backlog-links`).

#### Scenario: Link to another backlog accepted
- **WHEN** the review of `core` sends a `Depends On` `add` row from `B1-IAM-0003` to `B2-PAY-0001`, a story of `payments`
- **THEN** the row is written, and Apply adds `B2-PAY-0001` to the story's `Depends On`

#### Scenario: Link to no story rejected
- **WHEN** a `Depends On` `add` row names `B9-ZZZ-0001`, which no backlog of the data folder holds
- **THEN** the batch is rejected naming `B9-ZZZ-0001` and nothing is written

#### Scenario: Title checked across backlogs
- **WHEN** a `Depends On` `add` row names `B2-PAY-0001` with a `targetTitle` that is not that story's Title
- **THEN** the batch is rejected naming the Title mismatch

## MODIFIED Requirements

### Requirement: Review CSV file
A review of a backlog SHALL be stored as a CSV file in the `reviews` folder with the same file name as the backlog it reviews (for example `reviews/data-portal.csv` for `backlogs/data-portal.csv`). One row SHALL describe one field edit or one whole-story action and SHALL have the columns `Story ID`, `Field`, `Action`, `Current`, `Suggested`, `Reason`, `Area`, `Confidence`, `Group` and `Status`.

- `Story ID` is the ID of the story the edit applies to, or `NEW-<n>` for a story to be created (see "Split suggestions").
- `Field` is one of `Epic`, `Feature`, `Title`, `User Story`, `Sprint points`, `Depends On`, `User Acceptance Criteria`, `Notes`, `Clarifications`, `Backlog` (a `move` row, or an `add-story` row naming the backlog a new story is created in) and `Story` (a `delete` row).
- `Action` is one of `replace`, `add`, `remove`, `append`, `resolve`, `add-story`, `move` and `delete`.
- `Area` is one of `Hierarchy`, `INVEST`, `Acceptance criteria`, `Clarification` and `Consistency`.
- `Confidence` is `ready` (apply as-is) or `confirm` (a proposed default the user must check).
- `Status` is `open`, `applied` or `dismissed`; a new row is `open`.
- `Reason` is one sentence stating what is wrong.

A row with `Action` = `unlock`, written by a version that had story locks, SHALL be read without error as a stale row that offers Dismiss only and is never applied. A file written before this change SHALL read as before.

#### Scenario: One row per edit
- **WHEN** a review finds a missing failure-path criterion on one story and a typo on another
- **THEN** the review CSV has two rows, each with its own Story ID, Field, Action and Reason

#### Scenario: Open in Excel
- **WHEN** the user opens a review CSV in Excel
- **THEN** it opens as UTF-8 with all columns readable

#### Scenario: Old unlock row
- **WHEN** a review file written before this change holds an open `unlock` row
- **THEN** the file loads without error, the row is shown as out of date with Dismiss only, and Accept all leaves it open

#### Scenario: Whole-story rows read back
- **WHEN** a review file holds a `Backlog` `move` row and a `Story` `delete` row
- **THEN** both load as suggestions of their stories, each shown with its own Apply

### Requirement: Script validates review rows
The script SHALL reject the whole input, write nothing, and report every problem found when any finding: names a Story ID that is not in the backlog (other than `NEW-<n>` on an `add-story` row); names a story that is frozen; uses a Field, Action, Area or Confidence outside the allowed values (`unlock` is no longer an allowed Action); has an empty `Suggested` (other than on a `delete` row, whose `Suggested` must be empty); uses an Action that does not fit the Field (for example `add` on `Title`, `remove` on a Field other than `Depends On` and `User Acceptance Criteria`, `add` on a Field other than `Depends On` and `User Acceptance Criteria`, `move` on a Field other than `Backlog`, or `delete` on a Field other than `Story`); has an `add-story` row without a Group or a `NEW-<n>` ID, or a new story without a Title; belongs to a Group whose rows do not all have `Confidence` = `confirm`; breaks a rule of "Move suggestions", "Delete suggestions" or "A split's new story in another backlog"; or is a `Depends On` `add` row whose entry is not a story ID in the backlog or in another backlog of the data folder, is the story itself, or is a `NEW-<n>` that is not in the same Group. A `Depends On` `remove` row SHALL be accepted when the story lists the entry in its `Depends On`, whether or not a story holds that entry, and SHALL be rejected when the story does not list it; the entry may be a code no story holds, the story's own code or a `NEW-<n>`. Each problem about a finding SHALL name the finding by its position in the input. When the input is not valid JSON, the script SHALL report the parser's message and the position of the failure. The script SHALL ignore any `Current` or `Status` the caller supplies.

#### Scenario: Unknown story
- **WHEN** a finding names `ZZ-0009`, which is not in the backlog
- **THEN** the script exits with an error naming `ZZ-0009` and no review file is created or changed

#### Scenario: Empty suggestion
- **WHEN** a finding that is not a `delete` row has an empty `Suggested`
- **THEN** the script rejects it, because every finding must carry a field edit

#### Scenario: All problems reported together
- **WHEN** the input has an unknown Story ID and an invalid Action
- **THEN** the error output lists both

#### Scenario: Malformed JSON
- **WHEN** the input has a missing comma after the 3rd finding
- **THEN** the error includes the JSON parser's message and the position it reports, and nothing is written

#### Scenario: Row for a frozen story
- **WHEN** a batch has a `replace` row for a frozen story
- **THEN** the batch is rejected, naming the story and saying it is frozen, and nothing is written

#### Scenario: Unlock action refused
- **WHEN** a finding has `Action` = `unlock`
- **THEN** the batch is rejected as an unknown Action and nothing is written

#### Scenario: Remove a link to a story that does not exist
- **WHEN** `B1-IAM-0003` lists `B1-IAM-0099` in `Depends On`, no story holds `B1-IAM-0099`, and a `Depends On` `remove` row for `B1-IAM-0003` has `suggested` `B1-IAM-0099`
- **THEN** the row is accepted and written

#### Scenario: Remove a link to the story itself
- **WHEN** `B1-IAM-0003` lists `B1-IAM-0003` in `Depends On` and a `remove` row for it has `suggested` `B1-IAM-0003`
- **THEN** the row is accepted and written

#### Scenario: Remove a link to a proposed story
- **WHEN** `B1-IAM-0003` lists `NEW-4` in `Depends On` and a `remove` row for it has `suggested` `NEW-4`
- **THEN** the row is accepted and written, without a Group

#### Scenario: Remove a link the story does not list
- **WHEN** a `Depends On` `remove` row has `suggested` `B1-IAM-0099` and the story does not list it
- **THEN** the batch is rejected, saying the story does not depend on `B1-IAM-0099`

#### Scenario: Add keeps its checks
- **WHEN** a `Depends On` `add` row has `suggested` `B1-IAM-0099`, which no story in the data folder holds, or the story's own code
- **THEN** the batch is rejected and nothing is written

#### Scenario: Move on the wrong Field
- **WHEN** a finding has `Action` `move` and `Field` `Epic`
- **THEN** the batch is rejected, saying `move` fits only `Backlog`

### Requirement: Every finding yields a field edit row
Every finding of a review about a story that is not frozen SHALL produce at least one review row; a finding SHALL NOT be left as advice only. A finding about a frozen story SHALL NOT be written as a row: it SHALL be reported in the report text as a suggestion to supersede the story (see the `backlog-review-skill` capability). The edit for each kind of finding SHALL be:

- Wording, typo or weak "so that": `replace` on the field.
- Missing or vague acceptance criterion: `add` or `replace` on `User Acceptance Criteria`.
- Duplicate or unwanted acceptance criterion: `remove` on `User Acceptance Criteria`, with `Suggested` = the label of the criterion (for example `AC4`).
- A value only the user can decide (for example a page size, a relevance threshold, missing Sprint points): `replace` with a proposed default, `Confidence` = `confirm`.
- A story or feature in the wrong place within the backlog: `replace` on `Epic` or `Feature`.
- A story that belongs in another backlog of the data folder: `move` on `Backlog` (see "Move suggestions").
- A story that is no longer needed, such as a duplicate of a story in this or another backlog that already covers it: `delete` on `Story`, `Confidence` = `confirm` (see "Delete suggestions"). When it is unclear which of two stories to keep, an `append` to `Clarifications` asking which to keep instead.
- A dependency problem: `add` or `remove` on `Depends On`; the link may name a story of another backlog.
- An open question (for example a single-story feature): `append` the question to `Clarifications` (see "Clarification suggestion rows"), `Confidence` = `confirm`. A fact or decision worth recording, as opposed to something awaiting an answer, MAY still be an `append` to `Notes`.
- A story that is too large or covers several needs: a split group (see "Split suggestions"), whose new stories may go to another backlog (see "A split's new story in another backlog").

#### Scenario: Value only the user can decide
- **WHEN** the review finds that a pagination criterion does not state the page size
- **THEN** it suggests a replacement criterion with a concrete page size and marks the row `confirm`

#### Scenario: Open question becomes a note
- **WHEN** the review finds a Feature with a single story
- **THEN** it suggests appending the question "split, merge or intended?" to that story's Clarifications and marks the row `confirm`

#### Scenario: Objection to a frozen story
- **WHEN** the review finds a frozen story far over the size limit
- **THEN** it writes no row for it and the report suggests superseding the story

#### Scenario: Duplicate of a story in another backlog
- **WHEN** a story of `core` repeats a story of `payments` that covers the same need
- **THEN** the review writes a `delete` row with `confirm` for the story of `core` and names the `payments` story in the Reason
