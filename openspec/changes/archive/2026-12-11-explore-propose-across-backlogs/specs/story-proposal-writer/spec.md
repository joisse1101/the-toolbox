## ADDED Requirements

### Requirement: Depends On a story of another backlog
The writer SHALL accept a `Depends On` entry that names a story of another backlog of the same data folder, as its ID or as `{id, title}`, and SHALL store it as that story's ID. A given Title SHALL be checked against that backlog's story, read with the IDs the portal derives. An entry that names no story anywhere in the data folder SHALL still be rejected, and the writer SHALL write only the given backlog's proposals file.

#### Scenario: Link to another backlog's story
- **WHEN** a new story for backlog `core` lists `{id: "PAY-0001", title: "Refund a card payment"}` and backlog `payments` holds `PAY-0001` with that Title
- **THEN** the story is written to `core`'s proposals file with `PAY-0001` in Depends On, and no file of `payments` changes

#### Scenario: Title mismatch in another backlog
- **WHEN** the entry names `PAY-0001` with a Title that `payments`' `PAY-0001` does not have
- **THEN** nothing is written and the message names backlog `payments` and what `PAY-0001` holds now

#### Scenario: No such story anywhere
- **WHEN** a story lists `ZZZ-0009` and no backlog of the data folder holds it
- **THEN** it is rejected naming `ZZZ-0009`, and nothing is written

## MODIFIED Requirements

### Requirement: Input format and validation
Each item in the input list SHALL be either a new story or a patch. An item without an `id` key is a **new story** and SHALL give Epic, Feature, Title, User Story (the full "As a …, I want …, so that …" text), Sprint points, Depends On (a list), User Acceptance Criteria (a list of `AC<n>: Given …, when …, then …` lines) and optionally Notes. An item with an `id` key is a **patch** (see "Patching proposals"). The writer SHALL reject a new story that: lacks Epic, Feature or Title; has a User Story that does not follow the format; has Sprint points other than 1, 2, 3, 5, 8 or 13; has no acceptance criteria or one that does not follow Given-When-Then; contains line breaks in a single-line field (every field except Notes); or has unknown keys. Notes MAY span several lines; line endings SHALL be stored as `\n` and leading and trailing blank space removed. Valid Depends On entries are the ID of a story in the backlog, the ID of a story in another backlog of the data folder (see "Depends On a story of another backlog"), a `NEW-<k>` naming another new story of the same input, and `proposed:NEW-<n>` naming a story already in the proposals file; any other entry, a story depending on itself, and a dependency cycle SHALL be rejected.

#### Scenario: Over the size limit
- **WHEN** a story has Sprint points 21
- **THEN** it is rejected with a message that stories above 13 points are split

#### Scenario: Unknown backlog dependency
- **WHEN** a story depends on `IAM-0099` and no backlog of the data folder has such a story
- **THEN** it is rejected naming `IAM-0099`

#### Scenario: Dependency inside the input
- **WHEN** new story 2 lists `NEW-1` in Depends On and new story 1 is in the same input
- **THEN** after writing, story 2's Depends On holds the real ID assigned to story 1

#### Scenario: Dependency on an earlier proposal
- **WHEN** a story lists `proposed:NEW-7` and `NEW-7` is in the proposals file
- **THEN** its Depends On holds `NEW-7`; if the file has no `NEW-7` the story is rejected

#### Scenario: Priority refused
- **WHEN** a story includes a `priority` key
- **THEN** it is rejected as an unknown key, like any other key the format does not define

#### Scenario: Multi-line Notes
- **WHEN** a new story or a patch gives Notes with two lines
- **THEN** it is accepted and stored with both lines

#### Scenario: Other fields stay one line
- **WHEN** a Title or a clarification question contains a line break
- **THEN** the item is rejected
