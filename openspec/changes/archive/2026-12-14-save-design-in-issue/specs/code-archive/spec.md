# Spec Delta

## MODIFIED Requirements

### Requirement: The slice is reduced to its record
Archive's cleanup mode SHALL reduce a slice only when its PR has merged, which it SHALL take as `origin/<default branch>` holding the slice's `ARCHIVED.md` after a fetch, or as the user's answer when git ignores `ARCHIVED.md`. It SHALL delete the working files present (`UC-<slice>.md`, `tasks.md`, `review.md`, `validation.md`, `validation.partial.md`, `decisions.md`, `review-comments.md`) and the `designs/` folder with the artboard copies in it, after the user picks "Delete them", saying first when any is untracked. It SHALL keep `ARCHIVED.md`, `source.json` and any other file, and SHALL NOT edit a story.

#### Scenario: PR not merged yet
- **WHEN** cleanup runs on a slice whose `ARCHIVED.md` is not on `origin/main`
- **THEN** it deletes nothing and says the slice's PR has not merged

#### Scenario: Merge cannot be detected
- **WHEN** the project's `.gitignore` ignores `ARCHIVED.md`, so `origin/main` can never hold it
- **THEN** cleanup says the merge cannot be detected, asks once whether the slice's PR has merged, and deletes nothing on "No"

#### Scenario: Files untracked
- **WHEN** the slice folder has never been committed
- **THEN** the question says the delete is permanent, and on "Delete them" only `ARCHIVED.md` and `source.json` remain

#### Scenario: Files tracked
- **WHEN** the working files are tracked by git and cleanup runs on branch `feat/next`
- **THEN** on "Delete them" it stages the deletions by explicit path and commits them as `chore(plans): reduce archived slice <backlog>/<slice>` without a confirmation word

#### Scenario: Cleanup on main
- **WHEN** cleanup deletes tracked files while on `main`
- **THEN** it stages the deletions, names a confirmation word and ends its turn

#### Scenario: User keeps the files
- **WHEN** the user picks "Keep them"
- **THEN** cleanup deletes nothing, and a later run offers the delete again

#### Scenario: An unknown file in the folder
- **WHEN** the slice folder holds a file not in the list, such as `notes.md`
- **THEN** cleanup names it, keeps it, and does not delete it

#### Scenario: Review comments removed
- **WHEN** the slice folder holds `review-comments.md` and cleanup runs after the merge
- **THEN** it lists the file with the other working files and deletes it on "Delete them"

#### Scenario: Design copies removed
- **WHEN** the slice folder holds a `designs/` folder with three artboard copies and cleanup runs after the merge
- **THEN** it lists the folder and its three files with the working files, and on "Delete them" the folder is gone, because the merged code is then the only source of truth for the screens

#### Scenario: Only the design folder is deleted recursively
- **WHEN** the slice folder holds another subfolder besides `designs/`
- **THEN** cleanup names that subfolder, keeps it and deletes nothing in it
