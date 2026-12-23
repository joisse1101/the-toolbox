# code-multi-change-run Specification

## Purpose

Carries several proposed OpenSpec changes to one committed branch each with one command, in dependency order, so the user reviews and opens the PRs after the run instead of starting each change by hand.

## Requirements

### Requirement: Run takes several OpenSpec changes
The command `/jois-code:run changes <name> ...` SHALL work on every named OpenSpec change. The word `changes` SHALL be required. When no name follows it, the run SHALL ask which of the active changes to run and SHALL start nothing until the user answers. Each change SHALL pass through the stages, fix rounds, archive run mode and decision log that the `code-change-run` spec defines, except where this spec says otherwise. The two fix rounds SHALL be counted for each change separately.

#### Scenario: Three changes
- **WHEN** the user runs `/jois-code:run changes add-a add-b add-c`
- **THEN** each of the three changes goes through apply, verify and archive on its own branch

#### Scenario: No names
- **WHEN** the user runs `/jois-code:run changes`
- **THEN** the run lists the active changes, asks which to run and starts nothing until the user answers

### Requirement: Run orders changes by their Depends on lines
A line of a change's `proposal.md` that starts with `Depends on:` SHALL name, separated by commas, the changes it needs. A missing line or the value `none` SHALL mean no dependency. The run SHALL run every change after the changes it depends on, and SHALL otherwise keep the order the user typed. A dependency that is not among the named changes SHALL count as met only when it is archived on `main` (or `master`).

#### Scenario: Dependency typed last
- **WHEN** the user runs `changes add-b add-a` and `add-b` holds `Depends on: add-a`
- **THEN** `add-a` runs before `add-b`

#### Scenario: Met dependency
- **WHEN** a change depends on a change that is archived on `main` and not named
- **THEN** the run treats the dependency as met and starts the change's branch from `main`

### Requirement: Run checks the named changes first
Before it changes anything, the run SHALL stop and name the reason when a named change does not exist, fails `openspec validate <name> --strict`, depends on a change that is neither named nor archived on `main`, or is part of a dependency cycle, or when a needed stage is not installed.

#### Scenario: Missing dependency
- **WHEN** `add-b` depends on `add-a`, which is active and not named
- **THEN** the run names both, creates no branch and starts no stage

#### Scenario: Cycle
- **WHEN** `add-a` and `add-b` depend on each other
- **THEN** the run names the cycle and starts nothing

### Requirement: Run checks the branches and the tree first
Before it changes anything, the run SHALL also stop when a change's dependencies cannot share one starting branch, when `feat/<name>` exists without that change or is checked out in another worktree, or when the working tree holds an edit or an untracked file outside `openspec/changes/`. Unlike the one-change form, it SHALL accept a start on `main`, `master` or a detached HEAD.

#### Scenario: Unrelated edit
- **WHEN** a tracked file outside `openspec/changes/` has uncommitted edits
- **THEN** the run names the file and starts nothing

#### Scenario: Start on main
- **WHEN** the user runs the form on `main` with a clean tree
- **THEN** the run goes on, and commits nothing on `main`

#### Scenario: Two unrelated dependencies
- **WHEN** `add-c` depends on `add-a` and `add-b`, which do not depend on each other and are not merged
- **THEN** the run names them, says to add a `Depends on:` line between them and starts nothing

### Requirement: Run resumes on a change branch
When the current branch is `feat/<name>` of a named change, that change's uncommitted edits SHALL NOT stop the run, and that change SHALL run first.

#### Scenario: Interrupted run
- **WHEN** the run is started on `feat/add-b`, which holds uncommitted edits of `add-b`
- **THEN** the run goes on and continues `add-b` before the others

### Requirement: Run confirms the order once
After the checks, the run SHALL show the run order, the branch and starting point of each change, and each pair of changes without a dependency between them that hold delta specs for the same capability. It SHALL ask one yes-or-no question and SHALL create no branch until the user says yes, and SHALL NOT ask about the order again in that run. With `--approved` as the first word after `changes`, it SHALL show the same facts, ask nothing and go on. `--approved` is not a change name.

#### Scenario: User says no
- **WHEN** the user answers no to the order
- **THEN** the run creates no branch and changes nothing

#### Scenario: Two changes touch one spec
- **WHEN** `add-a` and `add-b` are independent and both hold a delta spec for `login`
- **THEN** the question names the pair and `login` as a likely merge conflict

#### Scenario: Approved start
- **WHEN** the run is started with `changes --approved add-a add-b`
- **THEN** it prints the order and the branches and starts `add-a` without a question

### Requirement: Run gives each change its own branch
Each change SHALL run on `feat/<name>`. The branch SHALL start from `main` (or `master`) when the change has no unmerged dependency, and otherwise from the dependency branch that contains every other one. A change SHALL NOT be stacked on a change it does not depend on.

#### Scenario: Independent changes
- **WHEN** `add-a` and `add-b` have no dependency
- **THEN** `feat/add-b` holds no commit of `add-a`

#### Scenario: Stacked change
- **WHEN** `add-b` depends on `add-a`
- **THEN** `feat/add-b` starts from the end of `feat/add-a`

### Requirement: Run brings each change's state to its branch
When the change's folder is not in the working tree after the switch, the run SHALL restore it from the branch the run started on. An existing `feat/<name>` that holds the change SHALL be reused, and the change SHALL continue from what that branch shows.

#### Scenario: Proposal committed on the starting branch
- **WHEN** the change folders are committed only on the branch the run started on
- **THEN** each change's branch holds its own change folder, and none of that branch's other commits

#### Scenario: Rerun
- **WHEN** the run is started again and `feat/add-a` already holds the archived `add-a`
- **THEN** no stage runs for `add-a`, and its dependents build on that branch

### Requirement: Run isolates a blocked change
A change is blocked when a stop of the one-change form holds for it, or when files that are not archive's own are left uncommitted after its archive. The run SHALL then commit its uncommitted files, its change folder included, on `feat/<name>` as `chore(<name>): wip, run stopped at <stage>`, even while checks fail. It SHALL stage by explicit path, never another change's folder, and SHALL log the choice in `decisions.md`.

#### Scenario: Blocked task with edits
- **WHEN** apply of `add-a` reports `blocked:` and leaves edited files
- **THEN** `feat/add-a` ends in a `wip` commit, `add-b`, which depends on it, is skipped, and `add-c`, which does not, runs on a branch that holds none of those edits

#### Scenario: Archive did not commit
- **WHEN** archive of `add-a` leaves only its own moved folder and synced specs uncommitted
- **THEN** the run commits them without `wip` in the subject, and `add-a` is done

#### Scenario: Other file left after archive
- **WHEN** an edit to a file that is not archive's own is left after archive of `add-a`
- **THEN** `add-a` is blocked at archive, and the choice is logged in the archived `decisions.md` without a permission prompt

### Requirement: Run skips the dependents of a blocked change
The run SHALL skip every change that depends on a blocked one, directly or through another, and SHALL go on with the rest. A question that a stage asks SHALL go to the user and SHALL NOT by itself block the change. A change whose branch ends in a `wip` commit SHALL NOT count as done, even when its folder is archived.

#### Scenario: Rerun after a block
- **WHEN** the user fixes the cause and runs the same command again
- **THEN** `add-a` continues on `feat/add-a`, and the skipped changes run after it

### Requirement: Run ends entirely when no change could continue
The run SHALL end as a whole when verify output has no readable labels, when archive asks for a confirmation word, or when the work-in-progress commit fails. Before it ends for one of the first two, it SHALL isolate the current change as for a blocked change.

#### Scenario: Old commit rule installed
- **WHEN** archive of the first change asks for a confirmation word
- **THEN** the run ends, starts no other change and says to reinstall the toolkit

### Requirement: Run ends with one summary per branch
When no change is left, the run SHALL switch back to the branch it started on and print, for each named change, its state (done, blocked or skipped), branch, starting point, commits, last verify warnings and suggestions, fix rounds and logged decisions. It SHALL give the order to open the PRs, dependencies first, and SHALL push nothing and open no PR.

#### Scenario: Mixed result
- **WHEN** `add-a` is blocked, `add-b` depends on it and `add-c` is done
- **THEN** the summary shows `add-a` blocked with its reason, `add-b` skipped because of `add-a`, and `add-c` done, and nothing has been pushed
- **AND** `add-a` also shows its `wip` commit
