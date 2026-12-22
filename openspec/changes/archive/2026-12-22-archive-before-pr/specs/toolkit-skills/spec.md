# Spec Delta

## ADDED Requirements

### Requirement: PR commands find unarchived work on the branch
Before they present anything, `jois-git:write-pr` and `jois-git:update-pr` SHALL look for unarchived work among the OpenSpec changes and story slices of the branch. Built work (every task ticked) that is not archived SHALL count as pending. Both commands SHALL apply the same rules.

#### Scenario: Built OpenSpec change
- **WHEN** the branch's commits touch `openspec/changes/<name>/`, that folder is not under `archive/` and every task in its `tasks.md` is ticked
- **THEN** the change counts as pending

#### Scenario: Built slice with no archive record
- **WHEN** a slice has a validation or review file for a commit on the branch, every task is ticked and it has no `ARCHIVED.md`
- **THEN** the slice counts as pending

#### Scenario: Archive record older than the latest validation or review
- **WHEN** a slice's `ARCHIVED.md` records a tested or reviewed commit that differs from the one in its `validation.md` or `review.md`
- **THEN** the slice counts as pending

#### Scenario: Unticked tasks
- **WHEN** an unarchived change or slice of the branch has an unticked task
- **THEN** the command shows one warning line that names it and asks no question about it

#### Scenario: Nothing to archive
- **WHEN** the branch has no unarchived change or slice
- **THEN** the command goes on with no question and no warning about archiving

### Requirement: PR commands ask before going on with pending work
When work is pending, `jois-git:write-pr` and `jois-git:update-pr` SHALL name it and ask once whether to archive first or go on without archiving. They SHALL NOT refuse the PR, and SHALL NOT archive or skip archiving without an answer.

#### Scenario: User goes on without archiving
- **WHEN** the user chooses to go on
- **THEN** the command continues as before and its presentation shows one warning line that names the work left unarchived

#### Scenario: User archives first
- **WHEN** the user chooses to archive first and every archive stage succeeds and commits
- **THEN** the command starts again from its first step, so the archive commit is among the commits it presents

#### Scenario: Archive does not finish
- **WHEN** an archive stage refuses, fails, is not installed or leaves its files uncommitted
- **THEN** the command says which work and why, pushes and creates nothing, and stops

#### Scenario: Archive does not replace the confirmation word
- **WHEN** archive has run from a PR command
- **THEN** the command still waits for its confirmation word before any push
