# Spec Delta

## ADDED Requirements

### Requirement: Stage commits each checked concern and loops until clean
After staging a concern and passing the project's checks, `/jois-git:stage` SHALL commit it without a confirmation word, with no attribution line added to the message, and SHALL print the short hash and the message. It SHALL then stage the next concern, until `git status` shows a clean tree apart from skipped files, and SHALL end by listing the commits made. On `main`, `master` or a detached HEAD it SHALL first create a feature branch as the `jois-git-commit-hygiene` rule says.

#### Scenario: Loop reaches a clean tree
- **WHEN** the tree holds three concerns and each passes the checks
- **THEN** the command SHALL commit them one after the other without asking, find the tree clean and list the three commits

#### Scenario: Commit carries no attribution line
- **WHEN** the command commits a concern
- **THEN** the commit message SHALL be the `type(scope): subject` message and its body, with no `Co-Authored-By` or other attribution line added

#### Scenario: Checks fail
- **WHEN** the checks fail and the staged concern is not the fix
- **THEN** the command SHALL NOT commit it, SHALL report the failure and stop

#### Scenario: Stage on main
- **WHEN** the command is about to commit its first concern on `main`
- **THEN** it SHALL create a feature branch named after the work and commit there

## REMOVED Requirements

### Requirement: Presentation ends the turn with a confirmation word
**Reason**: The commit rule no longer asks for a word before a commit.
**Migration**: Stage commits each checked concern and prints it, as "Stage commits each checked concern and loops until clean" says. Review the commits before the push, in write-pr.

### Requirement: The typed word commits and the loop continues
**Reason**: No word is typed any more, so the loop goes on by itself after each commit.
**Migration**: Read "Stage commits each checked concern and loops until clean".
