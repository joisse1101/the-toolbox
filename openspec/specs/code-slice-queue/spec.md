# code-slice-queue Specification

## Purpose

Builds several planned slices one after another without the user, each to a committed and archived branch, so that planning can go on while slices are built.

## Requirements

### Requirement: The queue takes planned slices
`/jois-code:run-slices` SHALL take one or more `<backlog>/<slice>` names, a backlog name, or nothing. A backlog name SHALL mean each of its slices that is planned and not archived, and nothing SHALL mean the same for every backlog. It SHALL take a slice only when its files are committed on the default branch, read from the remote when there is one.

#### Scenario: Whole backlog
- **WHEN** the backlog `habits` has two unbuilt slices and one archived slice and the user names `habits`
- **THEN** the two unbuilt slices are lined up

#### Scenario: Plan not merged
- **WHEN** a slice is committed only on a planning branch
- **THEN** it is not lined up, and the command says its plan must reach the default branch first

#### Scenario: Slices are git-ignored
- **WHEN** the project ignores the folder that holds its slices
- **THEN** the command starts nothing and says that the slices must be tracked in git

### Requirement: The queue orders slices by what they need
The queue SHALL run each slice after the slices on its `Depends on:` line and SHALL otherwise keep the order given. For a slice without that line, it SHALL propose the needed slices from the Preconditions section and SHALL treat the proposal as an open decision. It SHALL stop on a cycle.

#### Scenario: Chain
- **WHEN** `search` depends on `catalogue` and both are lined up
- **THEN** `catalogue` runs first

#### Scenario: Slice without the line
- **WHEN** the Preconditions of `search` say that `catalogue` is built and it has no `Depends on:` line
- **THEN** the command proposes `catalogue` as needed and asks the user to confirm

#### Scenario: Needed slice is not in the queue
- **WHEN** `search` needs `catalogue`, which is neither built nor lined up
- **THEN** `search` is listed as waiting for `catalogue` and is not started

### Requirement: The queue checks once before it starts
Before it creates a branch, a worktree or a session, the command SHALL show in one message the order, each branch and its starting point, and every open decision. It SHALL ask only when something is open, all at once, and SHALL write each answer to that slice's `decisions.md`. A `TBC` design decision, an unanswered question of an earlier run and a local environment file that the build worktree lacks SHALL each be an open decision.

#### Scenario: Nothing open
- **WHEN** every slice has its `Depends on:` line and nothing is open
- **THEN** the message is shown and the first slice starts without waiting

#### Scenario: TBC decision
- **WHEN** a slice has a design decision marked `TBC`
- **THEN** the message asks for it, and no slice starts before the answer

### Requirement: Each slice is built in a fresh session in one build worktree
The queue SHALL build one slice at a time, in one build worktree inside the project that is separate from the user's checkout. Each slice SHALL get its own new session, which runs `/jois-code:run slice <backlog>/<slice> --no-pr`. No session SHALL be started with permission checks turned off. The queue SHALL start no session while another one is working in the build worktree.

#### Scenario: User's checkout untouched
- **WHEN** the queue runs while the user edits files in the main checkout
- **THEN** no file or branch of that checkout changes

#### Scenario: Started twice
- **WHEN** the command is started while a slice session is still working
- **THEN** it starts no second session and says which slice is being built

### Requirement: Each slice gets its own branch
A slice SHALL be built on `feat/<slice>`. The branch SHALL start from the default branch when no needed slice is unmerged, and otherwise from the needed slice's branch that contains every other needed one. When no such branch exists, the command SHALL propose an added dependency in the check message. A slice already being built on another branch or in another worktree SHALL be listed as built elsewhere and SHALL NOT be started.

#### Scenario: Needed slice finished but not merged
- **WHEN** `search` needs `catalogue`, which is ready on `feat/catalogue`
- **THEN** `feat/search` starts from `feat/catalogue`

#### Scenario: Needed slice merged
- **WHEN** the record of `catalogue` is archived on the default branch
- **THEN** `feat/search` starts from the default branch

#### Scenario: Built elsewhere
- **WHEN** another branch checked out in another worktree holds ticked tasks of `accounts`
- **THEN** `accounts` is not started, and the slices that need it wait

### Requirement: A blocked slice does not stop the others
When a slice's session ends or waits without the slice being archived and committed, the queue SHALL mark the slice blocked and keep the reason. It SHALL commit the slice's uncommitted edits on its own branch as `chore(<slice>): wip, run stopped at <stage>`, start no slice that needs it, and go on with the rest. It SHALL NOT retry a blocked slice in the same run.

#### Scenario: One of three is blocked
- **WHEN** `catalogue` is blocked, `search` needs it and `export` needs nothing
- **THEN** `search` is not started and `export` is built from the default branch

#### Scenario: Session waits for an answer
- **WHEN** a slice session waits for input
- **THEN** the queue stops that session, keeps its question as the reason and frees the build worktree

#### Scenario: Commit refused
- **WHEN** the `wip` commit fails
- **THEN** the queue ends, stays on that branch and shows the output

### Requirement: The queue picks up new plans
Before each start, a queue that was started without slice names SHALL look again for planned slices on the default branch. It SHALL add a new slice only when it has a `Depends on:` line and no open decision. It SHALL list any other new slice as needing the user.

#### Scenario: Plan merged during the run
- **WHEN** a new slice with a `Depends on:` line and no open decision is merged while the first slice is built
- **THEN** it is built in the same run

#### Scenario: New slice with an open decision
- **WHEN** the new slice has a `TBC` decision
- **THEN** it is not started and appears in the ready list as needing the user

### Requirement: The queue ends with a ready list
At the end, and for the argument `status`, the command SHALL list every slice as merged, ready, blocked, waiting, being built, built elsewhere, needing the user or able to start. For a ready slice it SHALL show the branch, its base, the validation result, known limits and the decisions made without review. It SHALL then print one `/jois-git:write-pr stack` line with the ready branches, lowest first. `status` SHALL change nothing.

#### Scenario: Two ready, one blocked
- **WHEN** the queue ends with `catalogue` and `search` ready and `export` blocked
- **THEN** the list shows all three, the reason for `export`, and `/jois-git:write-pr stack feat/catalogue feat/search`

#### Scenario: New session
- **WHEN** the user runs `status` in a new session after the queue ended
- **THEN** the same slices are ready, because the state is read from the branches

#### Scenario: Ready branch was moved
- **WHEN** a ready branch was rebased after its tests, so its tested commit is no longer in its history
- **THEN** it stays ready, and the list says that it was tested before the move

### Requirement: The queue resumes from the branches
Running the command again SHALL skip merged and ready slices and SHALL continue an unfinished or blocked slice on its own branch. When the build worktree holds uncommitted edits, that slice SHALL come first.

#### Scenario: Session closed halfway
- **WHEN** the user's session closed after the first of three slices was ready
- **THEN** running the command again continues with the second

#### Scenario: Question answered
- **WHEN** a slice was blocked by a question and the user runs the command again
- **THEN** the question is in the check message, and after the answer the slice continues from its `wip` commit

### Requirement: The queue publishes nothing
The queue and its sessions SHALL NOT push, open, change or merge a PR, delete a branch, or rewrite a commit. When the queue ends it SHALL leave no `feat/<slice>` branch checked out in the build worktree, so that other commands can move the branches.

#### Scenario: All slices ready
- **WHEN** the last slice is ready
- **THEN** nothing was pushed, and the build worktree is on no branch
