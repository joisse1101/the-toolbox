# Spec Delta

## ADDED Requirements

### Requirement: source.json records each story's source issues
The slice writer SHALL read every `Source issue: <url>` line in the Notes of each story in scope, from the backlog, and SHALL record the URLs, in Notes order and without repeats, as that story's `issues` list in `source.json`. The writer SHALL compute the list itself and SHALL refuse an `issues` key sent by the caller. A story with no such line SHALL have no `issues` key.

#### Scenario: Story from an issue
- **WHEN** a slice covers a story whose Notes hold `Source issue: https://github.com/org/app/issues/42`
- **THEN** that story's entry in `source.json` has `issues` `["https://github.com/org/app/issues/42"]`

#### Scenario: Story with no issue
- **WHEN** no story in scope has a `Source issue:` line
- **THEN** `source.json` has no `issues` key and is byte-for-byte what the writer wrote before this change

#### Scenario: Caller sends issues
- **WHEN** the input to the slice writer gives an `issues` key for a story
- **THEN** nothing is written and the message says the writer reads issues from the backlog

### Requirement: The read script keeps the issues current
The story hash does not cover Notes, so a changed `Source issue:` line SHALL NOT make a slice stale. Instead, the slice read script SHALL compare each matched story's `Source issue:` lines with its `issues` list. On a difference it SHALL rewrite only that list in `source.json` and report the change, as it does for a shifted ID.

#### Scenario: Line added after planning
- **WHEN** a `Source issue:` line is added to the Notes of a story that a written slice covers
- **THEN** the next read adds the URL to that story's `issues`, reports it, does not report the slice stale, and changes no other byte of the slice

#### Scenario: Line removed
- **WHEN** the only `Source issue:` line of a covered story is deleted in the portal
- **THEN** the next read removes that story's `issues` key and reports it

#### Scenario: Renumber keeps the issues
- **WHEN** a story with `issues` changes ID because another story was added before it
- **THEN** the next read updates its `id` and its `issues` list is unchanged
