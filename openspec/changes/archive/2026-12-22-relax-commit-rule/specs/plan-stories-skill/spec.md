# Spec Delta

## ADDED Requirements

### Requirement: Plan commits the plan files after the freeze
After a slice is written, read back, verified and its stories frozen, `jois-story-plan` SHALL commit the slice's plan files without asking, staged by explicit path, with the message `docs(plans): plan <backlog>/<slice>`. It SHALL print the short hash and the files, SHALL say it leaves `user-stories.csv` to the user, and SHALL NOT push or stage any other file. On `main`, `master` or a detached HEAD it SHALL first create a feature branch as the `jois-git-commit-hygiene` rule says.

#### Scenario: Plan commits
- **WHEN** a slice with two clean copies and `design-system.css` is frozen on branch `feat/streaks`
- **THEN** plan stages `UC-<slice>.md`, `tasks.md`, `source.json` and the three `designs/` files by path, commits them with `docs(plans): plan <backlog>/<slice>` without asking, and names no other file

#### Scenario: Plan on main
- **WHEN** the slice is frozen while the branch is `main`
- **THEN** plan creates a feature branch named after the slice, commits the plan files there, and names the branch

#### Scenario: Files ignored by git
- **WHEN** `git check-ignore` reports the slice's `tasks.md` as ignored
- **THEN** plan says the files are ignored by the project's `.gitignore`, and commits nothing

#### Scenario: No git repository
- **WHEN** the current folder is not inside a git repository
- **THEN** plan commits nothing and says nothing more about git

#### Scenario: Early stop commits nothing
- **WHEN** the write is rejected, the read-back does not match, or a critical finding blocks the freeze
- **THEN** plan commits nothing

## REMOVED Requirements

### Requirement: Plan asks whether to commit the plan files
**Reason**: The commit rule no longer asks before a commit, and the freeze is already the point where the plan is final.
**Migration**: Plan commits the files itself, as "Plan commits the plan files after the freeze" says. A user who did not want the commit can undo it with `git reset HEAD~1` before pushing.
