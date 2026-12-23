# Spec Delta

## MODIFIED Requirements

### Requirement: PRs grouped by concern and confirmed
The skill SHALL propose groups of the branch's commits since the remote base branch, each one logical unit of work, and SHALL wait for the user to confirm them before it creates anything. Refactoring and feature commits SHALL NOT share a group. A group that depends on no other group SHALL be based on the default branch directly. In stack mode, which the `pr-stack-opening` spec defines, the skill SHALL keep one PR per branch instead of grouping.

#### Scenario: Small branch
- **WHEN** all commits on the branch form one concern
- **THEN** the skill SHALL propose a single PR

#### Scenario: Mixed branch
- **WHEN** the branch holds a refactor and an unrelated feature
- **THEN** the skill SHALL propose separate PRs for them and SHALL NOT create any until the user confirms

#### Scenario: Dependent groups
- **WHEN** a later group depends on an earlier one
- **THEN** its PR SHALL be based on the earlier group's branch and the skill SHALL tell the user to rebase it after the earlier PR merges, or to run `/jois-git:land`

#### Scenario: Local base branch is behind the remote
- **WHEN** the local base branch lacks commits that are already on the remote base and the current branch was cut from the remote base
- **THEN** the skill SHALL list only the commits the branch adds and SHALL NOT count the merged commits in any group or size

#### Scenario: Independent groups
- **WHEN** a split gives three groups and the second and third depend on no other group
- **THEN** the skill SHALL base the PRs of the second and third group on the default branch and not on the group before them

#### Scenario: Supporting commits
- **WHEN** the branch holds a feature commit and test, docs or OpenSpec archive commits that belong to it
- **THEN** those commits SHALL join the feature's group, and they SHALL form their own group only when the whole branch is that kind of change

#### Scenario: Large group
- **WHEN** a group has more than about 400 changed lines
- **THEN** the skill SHALL flag it

#### Scenario: Stack mode
- **WHEN** the command runs as `write-pr stack feat/a feat/b`
- **THEN** the skill SHALL propose one PR for each of the two branches, whatever concerns their commits hold

### Requirement: Confirmation before publishing
The skill SHALL show each PR's title, body, base and head and name a confirmation word before it pushes or creates a PR, and SHALL proceed only when the user types that word. It SHALL use a plain `git push` and SHALL NOT force-push. If an open PR already exists for the branch, it SHALL report it and open nothing, except in stack mode, where the other branches of the stack SHALL still get theirs.

#### Scenario: Word not typed
- **WHEN** the user replies with anything other than the confirmation word
- **THEN** nothing SHALL be pushed, no PR created and the default branch left as it was

#### Scenario: PR already open
- **WHEN** an open PR already exists for the branch
- **THEN** the skill SHALL report it and SHALL NOT push or create another

#### Scenario: Reset is announced
- **WHEN** the command was invoked on `main` with commits ahead of `origin/main`
- **THEN** the presentation SHALL state that local `main` will be set to `origin/main` after the PRs are pushed, so that the word authorizes the reset

#### Scenario: PR already open in a stack
- **WHEN** stack mode runs for `feat/a` and `feat/b` and only `feat/a` has an open PR
- **THEN** the skill SHALL report that PR and SHALL still propose one for `feat/b`
