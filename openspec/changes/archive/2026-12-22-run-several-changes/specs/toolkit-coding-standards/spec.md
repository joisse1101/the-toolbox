## REMOVED Requirements

### Requirement: Commits are staged deliberately
**Reason**: It held three behaviors, staging, passing checks and the message format, and the checks gain an exception. It is split into one requirement for each.
**Migration**: Read "Commits are staged by explicit path", "Commits wait for passing checks" and "Commit messages have a set format".

## MODIFIED Requirements

### Requirement: Commits are made without asking on a feature branch
Claude SHALL commit a finished concern without asking for a confirmation word once the checks pass, staged by explicit path, and SHALL print the short hash and the message. On `main`, `master`, a detached HEAD or an unreadable branch name it SHALL first create a `<type>/<kebab-subject>` branch. The rule's other limits SHALL apply.

#### Scenario: Finished concern on a feature branch
- **WHEN** Claude finishes a concern on branch `feat/x` and the checks pass
- **THEN** it SHALL stage the concern by explicit path, commit it without asking, and print the short hash and the message

#### Scenario: Commit on main
- **WHEN** Claude is about to commit while the branch is `main`
- **THEN** it SHALL create a feature branch named after the work, such as `fix/login-timeout`, and commit there, and SHALL NOT commit on `main`

#### Scenario: Branch name taken
- **WHEN** the branch name Claude chose already exists
- **THEN** it SHALL add a number to the name, such as `fix/login-timeout-2`, and SHALL NOT switch to the existing branch

#### Scenario: Red build still blocks the commit
- **WHEN** the project's build, type-check or tests fail and the concern is neither the fix nor the work-in-progress commit of a blocked change
- **THEN** Claude SHALL NOT commit, and SHALL report the failure

#### Scenario: A direct request
- **WHEN** the user says "commit this"
- **THEN** Claude SHALL stage the named paths, commit them once the checks pass and print the short hash and message, without naming a confirmation word

#### Scenario: No other limit is loosened
- **WHEN** Claude commits without asking
- **THEN** it SHALL still keep one concern per commit, never use `git add .`, `git add -A` or `git commit -a`, and write a `type(scope): subject` message

#### Scenario: Blocked change keeps its work
- **WHEN** `/jois-code:run changes` finds a change blocked with uncommitted edits and failing checks
- **THEN** it SHALL commit them on `feat/<name>` with a subject that starts with `wip`, and SHALL NOT push

## ADDED Requirements

### Requirement: Commits are staged by explicit path
The jois-git-commit-hygiene rule SHALL require staging files by explicit path, SHALL forbid `git add .`, `git add -A` and `git commit -a`, and SHALL require reviewing `git status` and the staged diff before a commit. It SHALL require a non-interactive method to stage part of a file that mixes concerns.

#### Scenario: Blind staging forbidden
- **WHEN** Claude stages files for a commit
- **THEN** it SHALL name each path and SHALL NOT use `git add .`, `git add -A` or `git commit -a`

### Requirement: Commits wait for passing checks
The jois-git-commit-hygiene rule SHALL forbid committing while the project's build, type-check or tests fail, unless the commit is the fix. The one other exception SHALL be the work-in-progress commit that `/jois-code:run changes` makes for a blocked change on that change's own branch.

#### Scenario: Red build blocks a commit
- **WHEN** the project's build or tests fail
- **THEN** Claude SHALL NOT propose or make a commit until they pass, unless the commit is the fix itself or the work-in-progress commit of a blocked change in `/jois-code:run changes`

#### Scenario: Blocked change keeps its work
- **WHEN** `/jois-code:run changes` finds a change blocked with uncommitted edits and failing checks
- **THEN** it SHALL commit them on `feat/<name>` with a subject that starts with `wip`, and SHALL NOT push

### Requirement: Commit messages have a set format
The jois-git-commit-hygiene rule SHALL require the message format `type(scope): subject`, with a lowercase imperative subject and no trailing period, and a `type` of `feat`, `fix`, `refactor`, `perf`, `style`, `docs`, `test`, `build`, `ci`, `chore` or `revert`.

#### Scenario: Message format
- **WHEN** Claude writes a commit message for a CSS-only tweak to the widget
- **THEN** the subject SHALL read like `style(widget): trim sparkline segment`, lowercase, imperative and without a trailing period
