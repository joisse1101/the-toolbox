# Spec Delta

## ADDED Requirements

### Requirement: A stack is moved when the default branch moved
When the default branch has commits that a stack lacks, stack mode SHALL move the lowest branch onto the default branch and each branch above it onto its new lower branch. It SHALL do so locally, without asking, before it presents the stack. When a branch of the stack is on the remote or has an open PR, it SHALL NOT move that stack, and SHALL warn that the default branch has moved.

#### Scenario: Stack is behind
- **WHEN** `origin/main` moved and neither `feat/a` nor `feat/b`, built on it, was ever pushed
- **THEN** both branches are moved, `feat/b` contains the new tip of `feat/a`, and nothing is pushed

#### Scenario: Lowest branch has an open PR
- **WHEN** `feat/a` has an open PR and `feat/b` has none
- **THEN** neither branch is moved, and the warning names `/jois-git:update-pr`

### Requirement: The top branch of a stack is tested
Stack mode SHALL run the documented tests on each branch that no other branch of the stack is based on, by the rules of the `pr-branch-sync` spec, and SHALL return to the starting branch afterwards. It SHALL run no tests on a lower branch. The body of a lower branch's PR SHALL say which branch was tested.

#### Scenario: Two branches
- **WHEN** a stack of `feat/a` and `feat/b` was moved
- **THEN** the tests run on `feat/b` only, and the PR body of `feat/a` says that they ran on `feat/b`

#### Scenario: Independent branches
- **WHEN** the branches `feat/x` and `feat/y` are both based on the default branch and were moved
- **THEN** the tests run on each of them

## MODIFIED Requirements

### Requirement: One word opens the whole stack
The command SHALL show every PR of the stack in one message, with title, base, head, body, size and warnings, and SHALL name one confirmation word for all of them. Before that word it SHALL push nothing and create nothing. It MAY move a branch that was never pushed before the word, and SHALL name each moved branch with its old and new tip.

#### Scenario: Word typed
- **WHEN** the user types the word after three PRs were shown
- **THEN** all three are pushed and opened, the lowest first, with no further word

#### Scenario: Change requested
- **WHEN** the user asks for another title instead
- **THEN** the whole stack is shown again with a new word

#### Scenario: Moved before the word
- **WHEN** the stack was moved and the user never types the word
- **THEN** the remote is unchanged, and the message names the old tip of each branch

### Requirement: An unpublished branch is moved after its base was merged
When a branch without a PR contains the last head commit of a merged PR, the command SHALL move the branch onto the default branch before it presents the stack. It SHALL move only a branch that no remote branch holds, and SHALL keep the move only when `git range-diff` pairs every old commit with one new commit. Otherwise it SHALL restore the branch, hold it and those above it back, and say why. It SHALL name each pair whose content changed.

#### Scenario: Base merged first
- **WHEN** the PR of `feat/a` was squash-merged and the never pushed `feat/b` was built on it
- **THEN** `feat/b` holds only its own commits on top of the default branch, and its PR is based on the default branch

#### Scenario: Conflict
- **WHEN** moving `feat/b` conflicts
- **THEN** `feat/b` is back at its old tip, nothing of it is pushed, and it is named with the reason

#### Scenario: Branch was pushed
- **WHEN** `feat/b` exists on the remote without a PR and its base was merged
- **THEN** the command does not move it and prints the commands for doing so by hand

#### Scenario: Neighbouring lines changed
- **WHEN** the move succeeds and `git range-diff` marks one pair as changed
- **THEN** the branch stays moved, and the presentation names that commit

### Requirement: Evidence comes from each branch
The command SHALL read the result files, decisions, scope and issues of a slice or change from the tip of its own branch, taken before any move. A PR SHALL list only the slices and changes that its branch adds over its base. A moved branch's PR body SHALL say that those recorded results come from before the move, apart from the tests that ran after it.

#### Scenario: Run from another branch
- **WHEN** the user runs the command on `main` for `feat/a`, whose slice record is only on that branch
- **THEN** the PR body holds the claim counts and tested commit of that record

#### Scenario: Two slices in a stack
- **WHEN** `feat/b` contains the archived slice of `feat/a` and its own
- **THEN** the PR of `feat/b` lists only its own slice
