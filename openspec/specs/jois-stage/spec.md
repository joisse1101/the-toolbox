# jois-stage Specification

## Purpose

Defines `/jois-git:stage`, the command that clears a messy working tree one concern at a time, each commit confirmed with a word.

## Requirements

### Requirement: Stage works through a dirty tree one concern at a time
`/jois-git:stage` SHALL read `git status` and the diffs, choose the first concern under the
jois-git-commit-hygiene rule, stage exactly that concern by explicit path and present it. It SHALL NOT
depend on an OpenSpec change. Deletions, renames or moves, regenerated or binary assets, a lockfile
and a format-only change SHALL each be their own concern, and a hand-written change over about 200
lines or 5 files, or spanning more than one layer, SHALL be split before it is presented.

#### Scenario: Mixed tree is split
- **WHEN** the working tree holds a bug fix and a 40-file deletion
- **THEN** the command SHALL present them as two separate commits, one after the other

#### Scenario: Works without a change
- **WHEN** no OpenSpec change exists
- **THEN** the command SHALL still run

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

### Requirement: Unsafe and partial content is handled explicitly
`/jois-git:stage` SHALL NOT stage untracked or modified files that look unsafe (secret files such as
`.env` or `*.pem`, and build output), SHALL list each by name as skipped, and SHALL NOT count them
against a clean tree. When one file mixes two concerns it SHALL split it by applying a prepared
patch to the index, since interactive staging does not work, or else report the file and ask the
user to split the edit. It SHALL NOT commit while the build or tests fail unless the commit is the
fix, and it SHALL NOT use `git add .`, `git add -A` or `git commit -a`.

#### Scenario: Secret file is skipped
- **WHEN** an untracked `.env` is in the tree
- **THEN** the command SHALL leave it unstaged and name it in its report

#### Scenario: Pre-staged changes
- **WHEN** the index already holds staged changes at the start
- **THEN** the command SHALL include them in its concern analysis and say so, not silently commit them as one block

#### Scenario: Red build
- **WHEN** the build fails and the staged concern is not the fix
- **THEN** the command SHALL NOT commit and SHALL report the failure
