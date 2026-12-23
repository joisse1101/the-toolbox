# Spec Delta

## MODIFIED Requirements

### Requirement: Triage takes one PR and finds its slice
The command `/jois-code:triage` SHALL take an optional PR number, and without one SHALL use the open PR of the current branch. It SHALL find the slice from the slice blocks of the PR body's Scope subsection, else from the slice folders whose commits are on the branch. When it cannot settle exactly one slice, it SHALL ask the user and read no comment before the answer.

#### Scenario: PR number given
- **WHEN** the user runs `/jois-code:triage 12` and the body of PR 12 has a Scope block headed `streaks`
- **THEN** triage works on the slice `streaks` and reads the comments of PR 12

#### Scenario: No argument
- **WHEN** the user runs `/jois-code:triage` on a branch with one open PR
- **THEN** triage uses that PR

#### Scenario: No open PR
- **WHEN** the current branch has no open PR and no number is given
- **THEN** triage reads no comment, says there is no open PR and stops

#### Scenario: Two slices
- **WHEN** the PR body names two slices
- **THEN** triage asks which one and reads no comment until the user answers

#### Scenario: Reduced slice with a backup
- **WHEN** the slice folder holds only `ARCHIVED.md` and `source.json` and a backup exists
- **THEN** triage restores the files, says so, and sorts the comments

#### Scenario: Reduced slice
- **WHEN** no backup exists, such as on another machine
- **THEN** triage says the working files are gone and writes nothing

## ADDED Requirements

### Requirement: Triage restores a reduced slice
For a reduced slice (only `ARCHIVED.md` and `source.json`) triage SHALL restore the working files from the backup before it sorts any comment. When there is no backup it SHALL say the working files are gone, write nothing and stop.

#### Scenario: Earlier answers come back
- **WHEN** the backup holds `review-comments.md` from an earlier round
- **THEN** triage does not sort those comments again

### Requirement: Triage removes restored files when no work is left
When triage restored a slice, it SHALL remove the working files again, backing them up first, once no entry of `review-comments.md` is `open` or `proposed` and no reply waits for the confirmation word. Otherwise it SHALL keep them and say the next archive removes them.

#### Scenario: Only questions
- **WHEN** the new comments are all questions
- **THEN** the slice folder is reduced again after the replies

#### Scenario: A bug to fix
- **WHEN** an entry is `open`
- **THEN** the files stay for apply's fix mode
