# Spec Delta

## MODIFIED Requirements

### Requirement: Run takes several OpenSpec changes
`/jois-code:run-changes <name> ...` SHALL build every named OpenSpec change, and `/jois-code:take-it-away changes` SHALL hand over to it. When no name is given, it SHALL ask which of the active changes to build and SHALL start nothing until the user answers. Each change SHALL pass through the stages, fix rounds, archive run mode and decision log that the `code-change-run` spec defines.

#### Scenario: Three changes
- **WHEN** the user runs `/jois-code:take-it-away changes add-a add-b add-c`
- **THEN** each of the three changes goes through apply, verify and archive on its own branch

#### Scenario: No names
- **WHEN** the user runs `/jois-code:take-it-away changes`
- **THEN** the command lists the active changes, asks which to build and starts nothing until the user answers

### Requirement: Run orders changes by their Depends on lines
A line of a change's `proposal.md` that starts with `Depends on:` SHALL name, separated by commas, the changes it needs. A missing line or the value `none` SHALL mean no dependency. The run SHALL build every change after the changes it depends on, and SHALL otherwise keep the order the user typed. A dependency that is not among the named changes SHALL count as met only when it is archived on the default branch or ready on its own branch.

#### Scenario: Dependency typed last
- **WHEN** the user names `add-b add-a` and `add-b` holds `Depends on: add-a`
- **THEN** `add-a` is built before `add-b`

#### Scenario: Met dependency
- **WHEN** a change depends on a change that is archived on the default branch and not named
- **THEN** the run treats the dependency as met and starts the change's branch from the default branch

#### Scenario: Dependency ready on its branch
- **WHEN** `add-b` depends on `add-a`, which is not named and is ready on `feat/add-a`
- **THEN** `feat/add-b` starts from `feat/add-a`

### Requirement: Run checks the named changes first
Before it changes anything, the run SHALL stop and name the reason when a named change does not exist, fails `openspec validate <name> --strict`, depends on a change that is neither named nor met, or is part of a dependency cycle, or when a needed stage is not installed. A change that is already on `feat/<name>` SHALL be validated by its own session instead.

#### Scenario: Missing dependency
- **WHEN** `add-b` depends on `add-a`, which is active, not built and not named
- **THEN** the run names both, creates no branch and starts no session

#### Scenario: Cycle
- **WHEN** `add-a` and `add-b` depend on each other
- **THEN** the run names the cycle and starts nothing

### Requirement: Run checks the branches and the tree first
Before it changes anything, the run SHALL also stop when a change's dependencies cannot share one starting branch, or when `feat/<name>` exists without that change. A change whose branch is checked out in another worktree SHALL be listed as built elsewhere and SHALL NOT be started. Uncommitted edits in the user's checkout, and commits of its branch that the default branch lacks, SHALL NOT stop the run, but it SHALL say that the build does not contain them.

#### Scenario: Unrelated edit
- **WHEN** a tracked file outside `openspec/changes/` has uncommitted edits in the user's checkout
- **THEN** the run says that the build does not contain them, and goes on

#### Scenario: Start on main
- **WHEN** the user runs the command on `main`
- **THEN** the run goes on, and commits nothing on `main`

#### Scenario: Two unrelated dependencies
- **WHEN** `add-c` depends on `add-a` and `add-b`, which do not depend on each other and are not merged
- **THEN** the run names them, says to add a `Depends on:` line between them and starts nothing

#### Scenario: Branch checked out by the user
- **WHEN** `feat/add-a` is checked out in the user's checkout
- **THEN** `add-a` is listed as built elsewhere, and the changes that need it are not started

### Requirement: Run resumes on a change branch
Running the command again SHALL pass over merged and ready changes and SHALL continue an unfinished or blocked change on `feat/<name>`. When the build worktree holds uncommitted edits of a named change, that change SHALL come first. When it holds edits of anything else, the run SHALL start nothing and name the files.

#### Scenario: Interrupted run
- **WHEN** the build worktree is on `feat/add-b` and holds uncommitted edits of `add-b`
- **THEN** the run continues `add-b` before the others

#### Scenario: Edits of a slice
- **WHEN** the build worktree holds uncommitted edits of a slice
- **THEN** the run starts nothing and names the files

### Requirement: Run gives each change its own branch
Each change SHALL be built on `feat/<name>`. The branch SHALL start from the default branch, read from the remote when there is one, when the change has no unmerged dependency, and otherwise from the dependency branch that contains every other one. A change SHALL NOT be stacked on a change it does not depend on.

#### Scenario: Independent changes
- **WHEN** `add-a` and `add-b` have no dependency
- **THEN** `feat/add-b` holds no commit of `add-a`

#### Scenario: Stacked change
- **WHEN** `add-b` depends on `add-a`
- **THEN** `feat/add-b` starts from the end of `feat/add-a`

### Requirement: Run brings each change's state to its branch
When `feat/<name>` does not hold the change yet, the run SHALL copy the change folder from the user's checkout, committed or not, and commit it on `feat/<name>` before the session starts. An existing `feat/<name>` that holds the change SHALL be reused, and the change SHALL continue from what that branch shows.

#### Scenario: Proposal not committed
- **WHEN** the folder of `add-a` is untracked in the user's checkout
- **THEN** `feat/add-a` holds it in a commit of its own before the session starts

#### Scenario: Proposal already on the default branch
- **WHEN** the default branch holds the active folder of `add-a` and there is no `feat/add-a`
- **THEN** `feat/add-a` starts with that folder, no proposal commit is made, and a copy in the user's checkout that differs is named as not used

#### Scenario: Proposal committed on the starting branch
- **WHEN** the change folders are committed only on the branch the user is on
- **THEN** each change's branch holds its own change folder, and none of that branch's other commits

#### Scenario: Rerun
- **WHEN** the run is started again and `feat/add-a` already holds the archived `add-a`
- **THEN** no session starts for `add-a`, and its dependents build on that branch

### Requirement: Run isolates a blocked change
A change is blocked when its session ends or waits without the change being archived and committed, or when files are left uncommitted after its archive. The run SHALL then commit its uncommitted files, its change folder included, on `feat/<name>` as `chore(<name>): wip, run stopped at <stage>`, even while checks fail. It SHALL stage by explicit path, keep the reason, and SHALL NOT retry the change in the same run.

#### Scenario: Blocked task with edits
- **WHEN** apply of `add-a` reports `blocked:` and leaves edited files
- **THEN** `feat/add-a` ends in a `wip` commit, `add-b`, which depends on it, is not started, and `add-c`, which does not, is built on a branch that holds none of those edits

#### Scenario: Archive did not commit
- **WHEN** archive of `add-a` leaves only its own moved folder and synced specs uncommitted
- **THEN** the session commits them without `wip` in the subject, and `add-a` is ready

#### Scenario: Other file left after archive
- **WHEN** an edit to a file that is not archive's own is left after archive of `add-a`
- **THEN** `add-a` is blocked at archive

### Requirement: Run skips the dependents of a blocked change
The run SHALL NOT start a change that depends on a blocked one, directly or through another, and SHALL go on with the rest. A question that has no default SHALL block only the change that raised it and those that need it. A change whose branch ends in a `wip` commit SHALL NOT count as ready, even when its folder is archived.

#### Scenario: Rerun after a block
- **WHEN** the user fixes the cause and runs the same command again
- **THEN** `add-a` continues on `feat/add-a`, and the changes that waited are built after it

#### Scenario: Session waits for an answer
- **WHEN** a change session waits for input
- **THEN** the run stops that session, keeps its question as the reason and goes on with the changes that do not need it

### Requirement: Run ends entirely when no change could continue
The run SHALL end as a whole when a session cannot be started, when verify output has no readable labels, when archive asks for a confirmation word, when the usage limit is reached, or when a commit in the build worktree fails. Except after a failed commit, it SHALL first isolate the current change as for a blocked change.

#### Scenario: Old commit rule installed
- **WHEN** archive of the first change asks for a confirmation word
- **THEN** the run ends, starts no other change and says to reinstall the toolkit

#### Scenario: Wip commit refused
- **WHEN** a hook refuses the `wip` commit
- **THEN** the run ends, stays on that branch in the build worktree and shows the output

### Requirement: Run ends with one summary per branch
At the end, and for the argument `status`, the command SHALL list every change as merged, ready, blocked, waiting, being built, built elsewhere, needing the user or able to start, with its reason. For a ready change it SHALL show the branch, its base, its commits and the logged decisions, fix rounds and verify warnings. It SHALL then print one `/jois-git:write-pr stack` line with the ready branches, lowest first. `status` SHALL change nothing.

#### Scenario: Mixed result
- **WHEN** `add-a` is blocked, `add-b` depends on it and `add-c` is ready
- **THEN** the list shows `add-a` blocked with its reason, `add-b` waiting for `add-a`, `add-c` ready and `/jois-git:write-pr stack feat/add-c`, and nothing has been pushed
- **AND** `add-a` also shows its `wip` commit

#### Scenario: Status in a new session
- **WHEN** the user runs `/jois-code:take-it-away changes status` after the run ended
- **THEN** the same changes are ready, because the state is read from the branches

## ADDED Requirements

### Requirement: Each change is built in its own session
Each change SHALL get its own new session, also when there is only one, which runs `/jois-code:run change <name> --unattended`. No stage SHALL run in the user's session. The run SHALL build one change at a time and SHALL start no session with permission checks turned off.

#### Scenario: One change
- **WHEN** only `add-a` is named
- **THEN** it is built in a new session, and the user's session receives the order, a short result and the ready list

#### Scenario: Started twice
- **WHEN** the command is started while a change or slice session works in the build worktree
- **THEN** it starts no second session and says what is being built

### Requirement: Changes are built outside the user's checkout
The run SHALL build in the build worktree that the `code-slice-queue` spec names, and SHALL change no file or branch of the user's checkout, except that it removes a proposal copy as the next requirement says. When it ends it SHALL leave no `feat/<name>` branch checked out in the build worktree, except after a failed commit.

#### Scenario: User keeps working
- **WHEN** the user edits files and switches branches while a change is built
- **THEN** the build is not affected, and no such file or branch is changed by the run

### Requirement: The copy of a committed proposal is removed
Once a change folder is committed on `feat/<name>`, the run SHALL remove the user's copy when all of its files are uncommitted and each is the same as the committed one. It SHALL otherwise keep the whole copy and name what differs. It SHALL say which copies it removed and where the change is now.

#### Scenario: Unchanged copy
- **WHEN** every file of the untracked folder of `add-a` is the same as in the commit on `feat/add-a`
- **THEN** the folder is removed from the user's checkout and the message names `feat/add-a`

#### Scenario: Copy edited since
- **WHEN** the user edits the `design.md` of `add-a` after it was copied
- **THEN** the whole folder stays, and the run names `design.md`

#### Scenario: File git ignores
- **WHEN** the folder also holds a file that git ignores
- **THEN** the whole folder stays, and the run names that file

#### Scenario: Proposal committed by the user
- **WHEN** the folder of `add-a` is committed on the user's branch
- **THEN** no file of it is removed

#### Scenario: Commit refused
- **WHEN** the commit of the proposal on `feat/add-a` fails
- **THEN** the user's copy stays

### Requirement: Answers reach the session
The run SHALL write each answer the user gave to that change's `decisions.md` on `feat/<name>` before its session starts, and SHALL NOT ask an answered question again.

#### Scenario: Question answered
- **WHEN** the user answers the question that blocked `add-a`
- **THEN** the next session of `add-a` finds the answer in `decisions.md` and does not stop on that question

### Requirement: Run shows the order and asks only what is open
Before it creates a branch, a worktree or a session, the run SHALL show in one message the order, the branch and starting point of each change, each pair of independent changes that hold delta specs for the same capability, and every open decision. It SHALL ask only when something is open, all at once. The unanswered question of an earlier run and a local environment file that the build worktree lacks SHALL each be open decisions.

#### Scenario: Nothing open
- **WHEN** every check passes and nothing is open
- **THEN** the message is shown and the first change starts without waiting

#### Scenario: Two changes touch one spec
- **WHEN** `add-a` and `add-b` are independent and both hold a delta spec for `login`
- **THEN** the message names the pair and `login` as a likely merge conflict

#### Scenario: Question of an earlier run
- **WHEN** `add-a` was blocked by a question and the user runs the command again
- **THEN** the question is in the message, and after the answer `add-a` continues from its `wip` commit

## REMOVED Requirements

### Requirement: Run confirms the order once
**Reason**: The run no longer touches the user's checkout, so a yes-or-no question about the order protects nothing. The order is still shown, and "Run shows the order and asks only what is open" replaces this requirement.
**Migration**: Type `/jois-code:take-it-away changes <names>`. The `--approved` word is gone.
