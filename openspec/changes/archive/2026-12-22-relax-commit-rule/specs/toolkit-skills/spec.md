# Spec Delta

## ADDED Requirements

### Requirement: Archive guidance commits the archive without asking
The archive guidance that `/jois-init:opsx` writes SHALL tell the session to commit the archived change by explicit path without a confirmation word, as the `jois-git-commit-hygiene` rule says, and never to push. When the argument ends with the word `run`, which `/jois-code:run` adds, the session SHALL drop that word, answer which change with the name, and sync the delta specs without asking. This repo's `openspec/config.yaml` SHALL hold the same block as the template.

#### Scenario: Manual archive
- **WHEN** the user runs `/opsx:archive add-login` on branch `feat/add-login`
- **THEN** the guidance tells the session to stage by explicit path and commit the archive without a confirmation word, and not to push

#### Scenario: Manual archive still asks its own questions
- **WHEN** the user runs `/opsx:archive add-login` without the word `run`
- **THEN** the guidance leaves archive's question about syncing the specs to the user

#### Scenario: Archive started by the run
- **WHEN** `/jois-code:run` starts `opsx:archive` with the argument `add-login run` on branch `feat/add-login`
- **THEN** the guidance tells the session to archive the change `add-login`, sync its specs without asking, commit without a confirmation word, and not to push

#### Scenario: Archive on main
- **WHEN** `opsx:archive` is about to commit on `main`
- **THEN** the guidance sends the session to the commit rule, which creates a feature branch before the commit

#### Scenario: Repo block matches the template
- **WHEN** the template block changes
- **THEN** the `jois-init:opsx` block of `operations.archive.guidance` in this repo's `openspec/config.yaml` is the same text

## MODIFIED Requirements

### Requirement: Apply orchestrator commits a checked group on an unprotected branch
The `jois-code:apply` command SHALL commit a finished group without a confirmation word when its tasks are all done, it is one concern, and nothing but its own files is staged or edited, creating a feature branch first on a protected branch as the `jois-git-commit-hygiene` rule says. It SHALL NOT run any test between groups. Otherwise it SHALL stop with nothing committed and say which condition failed.

#### Scenario: Passing group on a feature branch
- **WHEN** a group's tasks are all done on branch `feat/x` and only the group's files changed
- **THEN** the command SHALL stage those files by explicit path, commit them once, print the short hash and message, and take the next group without dispatching `test-runner`

#### Scenario: Group finished on main
- **WHEN** a group's tasks are all done while the branch is `main`
- **THEN** the command SHALL create a feature branch named after the slice or change, commit the group there and go on, and SHALL NOT commit on `main`

#### Scenario: Branch name cannot be read
- **WHEN** the command that reads the branch name fails
- **THEN** the command SHALL treat the branch as protected and create a feature branch before it commits

#### Scenario: Failing test run
- **WHEN** a test command in the final test task exits non-zero
- **THEN** that task SHALL run the fix loop, and the commits of earlier groups SHALL NOT have waited for any test

#### Scenario: A tracked file changes during the test run
- **WHEN** a tracked file outside the group's reported files differs from what the group reported
- **THEN** the command SHALL stop with nothing committed and SHALL NOT stage that file

#### Scenario: Group is more than one concern
- **WHEN** the group's diff is over about 200 lines or 5 files, or spans more than one layer
- **THEN** the command SHALL cut it into one commit per concern, and SHALL stop with nothing committed when one changed file holds two concerns

#### Scenario: Foreign changes present
- **WHEN** a file outside the group's reported files is staged or edited
- **THEN** the command SHALL NOT stage it and SHALL stop with nothing committed

### Requirement: Apply front matter matches the commit behavior
The `allowed-tools` of `jois-code:apply` SHALL include `Bash(git commit:*)`, `Bash(git branch --show-current:*)` and `Bash(git switch -c:*)`. Its `description` SHALL say that the command commits a finished group by itself, creating a feature branch first on a protected branch, and its `metadata.version` and `metadata.last_updated` SHALL be raised.

#### Scenario: Front matter updated
- **WHEN** the command file is read
- **THEN** `allowed-tools` SHALL list the three git entries, `git push` SHALL be absent, and the description SHALL mention the automatic commit

### Requirement: Apply guidance states when a concern is committed without asking
The apply guidance SHALL state when the session commits a finished concern without a confirmation word: its tasks are done, nothing foreign is staged or edited, no test runs between groups because the test task is the only gate, a protected branch gets a feature branch first, and nothing is pushed. It SHALL NOT restate the rest of the `jois-git-commit-hygiene` rule.

#### Scenario: Commit without a word
- **WHEN** a group of a change is done on branch `feat/x` and only its own files changed
- **THEN** the guidance SHALL permit the session to stage by explicit path and commit it without asking for a word, and SHALL say no test has to run first

#### Scenario: Protected branch
- **WHEN** the branch is `main`, `master` or a detached HEAD
- **THEN** the guidance SHALL send the session to the commit rule, which creates a feature branch before the commit, and SHALL NOT ask for a word

#### Scenario: Foreign changes present
- **WHEN** a file outside the concern's own files is staged or edited
- **THEN** the guidance SHALL tell the session to commit nothing and say which file

#### Scenario: No push
- **WHEN** the last group is committed
- **THEN** the guidance SHALL tell the session not to push

## REMOVED Requirements

### Requirement: Apply orchestrator stops for a commit after each group
**Reason**: Apply no longer stops for a confirmation word. A protected branch now gets a feature branch, and every doubtful case is the stop with nothing committed that "Apply orchestrator commits a checked group on an unprotected branch" already defines.
**Migration**: Read the protected-branch and doubtful-case scenarios of "Apply orchestrator commits a checked group on an unprotected branch".

### Requirement: Archive guidance states when a run's archive commits without asking
**Reason**: Every archive now commits without a word, so run mode no longer changes how archive commits. It keeps only its two answers.
**Migration**: Read "Archive guidance commits the archive without asking", and run `/jois-init:opsx` again in each project to rewrite the guidance block.
