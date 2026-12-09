# Spec Delta

## MODIFIED Requirements

### Requirement: PRs grouped by concern and confirmed
The skill SHALL read the commits on the branch since the base branch as it is on the remote, not as
it is in the local checkout, propose groups of commits that each form one logical unit of work, and
wait for the user to confirm the grouping before creating anything. Refactoring and feature commits
SHALL NOT share a group. Test, docs and OpenSpec archive commits SHALL join the group they belong to
and SHALL form their own group only when the whole branch is that kind of change. A group over about
400 changed lines SHALL be flagged. A group that depends on no other group SHALL be based on the
default branch directly, not on the previous group, so its PR never needs a restack.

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

## ADDED Requirements

### Requirement: Update-pr points to land for a stack
The `update-pr` command SHALL keep `disable-model-invocation: true` and its restack of the single current branch, and SHALL say, where it offers a restack, that `/jois-git:land` restacks a whole stack.

#### Scenario: Flag unchanged
- **WHEN** the front matter of `update-pr.md` is read
- **THEN** it SHALL still carry `disable-model-invocation: true`

#### Scenario: Pointer shown on a restack
- **WHEN** `update-pr` finds that the current PR needs a restack
- **THEN** its presentation SHALL mention `/jois-git:land` for the PRs above it
