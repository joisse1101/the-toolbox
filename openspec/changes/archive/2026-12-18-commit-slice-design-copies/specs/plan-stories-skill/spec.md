## MODIFIED Requirements

### Requirement: Plan asks whether to commit the plan files
After a slice is written, read back, verified and its stories frozen, `jois-story-plan` SHALL ask once with AskUserQuestion whether to commit the slice's plan files, with the options "Yes, commit" and "Not now". It SHALL commit only on "Yes, commit", staged by explicit path, with the message `docs(plans): plan <backlog>/<slice>`, and SHALL NOT push or stage any other file.

#### Scenario: User commits
- **WHEN** the user picks "Yes, commit" for a slice with two clean copies and `design-system.css`
- **THEN** plan stages `UC-<slice>.md`, `tasks.md`, `source.json` and the three `designs/` files by path, commits them with `docs(plans): plan <backlog>/<slice>`, and names no other file

#### Scenario: User declines
- **WHEN** the user picks "Not now"
- **THEN** plan commits nothing and says the files stay untracked until the user commits them

#### Scenario: Files ignored by git
- **WHEN** `git check-ignore` reports the slice's `tasks.md` as ignored
- **THEN** plan does not ask, says the files are ignored by the project's `.gitignore`, and commits nothing

#### Scenario: No git repository
- **WHEN** the current folder is not inside a git repository
- **THEN** plan does not ask and commits nothing

## ADDED Requirements

### Requirement: Plan commits only clean design copies
When plan commits, it SHALL stage the slice's clean bundled design copies and the deletion of a copy that a re-plan pruned and git tracks. It SHALL NOT stage a `.dc.html` copy, a raw copy, or a copy that the bundle script flagged. When git still ignores `designs/` because the project's `.gitignore` block is older, it SHALL stage no copy, and SHALL say the block is older and print the line that re-includes the folder.

#### Scenario: A flagged copy is never committed
- **WHEN** the bundle script exited with code 3 for one board, or plan saved a raw `<stem>.dc.html`
- **THEN** plan does not stage that copy, says it stays local, and commits the rest

#### Scenario: A pruned copy
- **WHEN** a re-plan removed a copy that an earlier commit tracked
- **THEN** the commit also stages the deletion of that copy

#### Scenario: Older ignore block
- **WHEN** `git check-ignore` reports `designs/` as ignored but not `tasks.md`
- **THEN** plan commits the three plan files as before, stages no design copy, says the project's `.gitignore` block is older, and prints the line that re-includes the folder
