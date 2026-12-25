# pr-stack-opening Specification

## Purpose

Opens one PR for each finished branch of a stack, as the branches are, so work built unattended reaches review with a single confirmation.

## Requirements

### Requirement: Stack mode opens one PR per branch
`/jois-git:write-pr stack <branch> ...` SHALL open one PR for each named branch, with that branch as its head. It SHALL NOT group commits by concern, cut a new branch or rename one. Without names it SHALL take the current branch and every unmerged local branch whose tip it contains.

#### Scenario: Named branches
- **WHEN** the user runs `/jois-git:write-pr stack feat/a feat/b feat/c`
- **THEN** three PRs are proposed, with the heads `feat/a`, `feat/b` and `feat/c`

#### Scenario: No names
- **WHEN** the current branch is `feat/c`, which contains the tips of the unmerged branches `feat/a` and `feat/b`
- **THEN** the same three PRs are proposed

#### Scenario: Several concerns on one branch
- **WHEN** `feat/a` holds a refactor commit and a feature commit
- **THEN** it still gets one PR, and the presentation says that the branch mixes concerns

### Requirement: Stack mode is offered on a stacked branch
When `write-pr` runs without `stack` on a branch that contains the tip of another unmerged local branch, it SHALL ask once whether to keep the branches as a stack or to group the commits by concern. It SHALL recommend keeping the branches.

#### Scenario: Top of a stack
- **WHEN** the user runs `/jois-git:write-pr` on `feat/b`, which contains the unmerged `feat/a`
- **THEN** the command asks once and creates nothing before the answer

#### Scenario: Ordinary branch
- **WHEN** the current branch contains no other unmerged branch
- **THEN** no question about a stack is asked

### Requirement: Each PR is based on the branch below it
The base of a PR SHALL be the nearest unmerged branch that its head contains, or the default branch when there is none. When that branch was not named and has no open PR, the command SHALL add it to the stack and say so in the presentation.

#### Scenario: Chain
- **WHEN** `feat/b` contains `feat/a`, and `feat/a` contains no unmerged branch
- **THEN** `feat/a` is based on the default branch and `feat/b` on `feat/a`

#### Scenario: Independent branch
- **WHEN** `feat/x` contains no other unmerged branch
- **THEN** its PR is based on the default branch and is marked as any order

#### Scenario: Missing branch below
- **WHEN** only `feat/b` is named and it contains the unmerged `feat/a`, which has no PR
- **THEN** `feat/a` is added and the presentation names it as added

### Requirement: A branch with an open PR is reused
A branch of the stack that has an open PR SHALL get no second PR and SHALL serve as the base of the one above. When its local tip differs from its remote tip, the command SHALL open nothing for it or for any branch above it, and SHALL point to `/jois-git:update-pr`.

#### Scenario: Lowest PR is already open
- **WHEN** `feat/a` has an open PR at its local tip and `feat/b` has none
- **THEN** one PR is proposed, for `feat/b` based on `feat/a`

#### Scenario: Unpublished commits
- **WHEN** `feat/a` has an open PR and a local commit that was not pushed
- **THEN** neither branch is pushed and the command names `/jois-git:update-pr`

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

### Requirement: A branch that is not ready is held back
The command SHALL open no PR for a branch whose newest commit subject says `wip`, or that a secret scan blocks, nor for any branch above it, and SHALL name each with the reason. A branch with built and unarchived work SHALL be reported, and the user asked once to include it or to hold it back. Stack mode SHALL NOT start an archive.

#### Scenario: Blocked in the middle
- **WHEN** the newest commit of `feat/b` is a `wip` commit in the stack `feat/a`, `feat/b`, `feat/c`
- **THEN** only `feat/a` is proposed, and `feat/b` and `feat/c` are named with the reason

#### Scenario: Unarchived work
- **WHEN** `feat/a` holds a slice whose tasks are all ticked and that is not archived
- **THEN** the user is asked once, and no archive stage is started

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

### Requirement: A failed step stops the stack above it
The command SHALL open the PRs from the lowest up. When a push or a creation fails, it SHALL open nothing above that branch, report what was opened, and leave independent branches unaffected. Running it again SHALL continue from what is open on the host.

#### Scenario: Second push fails
- **WHEN** `feat/a` was opened and the push of `feat/b` is refused
- **THEN** `feat/c` is not pushed, and the summary lists `feat/a` as opened and the other two as not opened

#### Scenario: Run again
- **WHEN** the command is run again after the cause was fixed
- **THEN** it opens `feat/b` and `feat/c` and reuses the PR of `feat/a`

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
