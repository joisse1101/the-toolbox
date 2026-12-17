## ADDED Requirements

### Requirement: Archive guidance states when a run's archive commits without asking
The archive guidance that `/jois-init:opsx` writes SHALL keep the confirmation-word path of the `jois-git-commit-hygiene` rule, except when the archive's argument ends with the word `run`, which `/jois-code:run` adds. Then the session drops that word, syncs the delta specs without asking, and commits by explicit path without a word, only on a branch other than `main` or `master`, and never pushes. This repo's `openspec/config.yaml` SHALL hold the same block as the template.

#### Scenario: Manual archive
- **WHEN** the user runs `/opsx:archive add-login` on branch `feat/add-login`
- **THEN** the guidance tells the session to stage by explicit path, show the summary and message, name a confirmation word and end the turn

#### Scenario: Archive started by the run
- **WHEN** `/jois-code:run` starts `opsx:archive` with the argument `add-login run` on branch `feat/add-login`
- **THEN** the guidance tells the session to archive the change `add-login`, sync its specs without asking and commit without a confirmation word, and not to push

#### Scenario: Run on a protected branch
- **WHEN** `opsx:archive` is started with the word `run` on `main`
- **THEN** the guidance sends the session to the confirmation-word path

#### Scenario: Repo block matches the template
- **WHEN** the template block changes
- **THEN** the `jois-init:opsx` block of `operations.archive.guidance` in this repo's `openspec/config.yaml` is the same text
