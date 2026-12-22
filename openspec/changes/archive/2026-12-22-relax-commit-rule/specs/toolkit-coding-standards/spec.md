# Spec Delta

## ADDED Requirements

### Requirement: Commits are made without asking on a feature branch
Claude SHALL commit a finished concern without asking for a confirmation word once the project's checks pass, staged by explicit path, and SHALL print the short hash and the message after each commit. On `main`, `master`, a detached HEAD or an unreadable branch name it SHALL first create a feature branch named after the work, as `<type>/<kebab-subject>`, and commit there. The rule's other limits SHALL still apply.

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
- **WHEN** the project's build, type-check or tests fail and the concern is not the fix
- **THEN** Claude SHALL NOT commit, and SHALL report the failure

#### Scenario: A direct request
- **WHEN** the user says "commit this"
- **THEN** Claude SHALL stage the named paths, commit them once the checks pass and print the short hash and message, without naming a confirmation word

#### Scenario: No other limit is loosened
- **WHEN** Claude commits without asking
- **THEN** it SHALL still keep one concern per commit, never use `git add .`, `git add -A` or `git commit -a`, and write a `type(scope): subject` message

### Requirement: Commits never rewrite pushed history
Claude SHALL NOT amend, rebase, reset or otherwise rewrite a commit that a remote branch already holds, because undoing it would need a force-push. A commit that no remote branch holds MAY be rewritten.

#### Scenario: Amend a local commit
- **WHEN** the last commit is on no remote branch and Claude wants to correct its message
- **THEN** Claude MAY amend it

#### Scenario: Amend a pushed commit
- **WHEN** `git branch -r --contains <commit>` lists a branch
- **THEN** Claude SHALL NOT amend or rebase that commit, and SHALL make a new commit instead

### Requirement: Opsx commands commit through the commit rule
The `opsx:apply` and `opsx:archive` commands SHALL define "ready to commit" as one concern being complete under the jois-git-commit-hygiene rule. `opsx:apply` SHALL commit after each concern rather than after the whole task list, and SHALL split a stage that violates the rule before committing it. Both commands SHALL commit without a confirmation word, as the rule and the guidance that `/jois-init:opsx` writes say, and SHALL never push.

#### Scenario: Apply commits per concern
- **WHEN** apply finishes a task whose changes are one complete concern
- **THEN** it SHALL commit that concern before starting a task that belongs to another concern

#### Scenario: Oversized stage is split first
- **WHEN** apply is about to commit a stage that spans several concerns
- **THEN** it SHALL unstage and commit only the first concern, then commit the rest as following commits

#### Scenario: Manual archive commits
- **WHEN** the user runs `/opsx:archive add-login` on branch `feat/add-login`
- **THEN** archive SHALL commit the archived change in the same turn, without a confirmation word, and SHALL NOT push

#### Scenario: Run's archive commits
- **WHEN** `/jois-code:run` started `opsx:archive` on branch `feat/add-login`
- **THEN** archive SHALL commit the archived change in the same turn, without a confirmation word

## REMOVED Requirements

### Requirement: Opsx commands defer to the commit rule
**Reason**: It made both commands stop for the confirmation word outside the cases the guidance permitted, and the commit rule no longer asks for a word.
**Migration**: Read "Opsx commands commit through the commit rule", and run `/jois-init:opsx` again in each project to rewrite the guidance blocks.

### Requirement: Commits require explicit approval
**Reason**: A commit stays on the user's machine until a push, and every push still needs the confirmation word. The word on each commit stopped unattended runs without guarding anything a push does not guard again.
**Migration**: Claude commits finished, checked concerns by itself on a feature branch, as "Commits are made without asking on a feature branch" says. Pushes keep the word under "A push needs the word except an unchanged restack". A user who wants to review commits does so in the PR, before the push.
