# Spec Delta

## ADDED Requirements

### Requirement: Run commits what a stage leaves uncommitted
The change form SHALL commit the change's own files that apply leaves uncommitted before it starts verify, and archive's own files that archive leaves uncommitted before it goes on. It SHALL do so with or without the apply and archive guidance and the commit rule. It SHALL stage by explicit path, commit only those paths, and never push. It SHALL NOT commit this way after a stage that reported `blocked:` or failed.

#### Scenario: Project without commit guidance
- **WHEN** apply finishes and leaves its edits uncommitted
- **THEN** the run commits them on the current branch before it starts verify

#### Scenario: Stage committed already
- **WHEN** apply commits all of its own work
- **THEN** the run makes no commit

#### Scenario: Resumed with every task ticked
- **WHEN** a rerun finds every task ticked and the change's edits uncommitted
- **THEN** the run commits them before it starts verify

#### Scenario: Archive left uncommitted
- **WHEN** archive moves the change and syncs its specs but commits neither
- **THEN** the run commits the archived folder and the synced specs, and goes on to the final summary

#### Scenario: Other change folder
- **WHEN** another change's folder holds uncommitted or staged files
- **THEN** the run's commit holds none of them

#### Scenario: Commit refused
- **WHEN** a hook refuses the commit
- **THEN** the run stops and shows the output

### Requirement: Run logs to an archived change without a prompt
The change form SHALL be allowed to write and edit `decisions.md` in an archived change folder without a permission prompt, as it is for an active one.

#### Scenario: Blocked after archive
- **WHEN** the run logs a choice for a change that is already archived
- **THEN** it updates the archived `decisions.md` and asks for no permission

## MODIFIED Requirements

### Requirement: Run checks the change before the first stage
Before the first stage, the change form SHALL stop with nothing changed and name the reason when the branch is `main`, `master` or a detached HEAD, when the change does not exist, when it fails `openspec validate <name> --strict`, or when a branch other than `feat/<name>` holds an edit or untracked file outside `openspec/changes/`. A change that is already archived SHALL skip the last two checks and get only the final summary.

#### Scenario: Protected branch
- **WHEN** the user runs the change form on `main`
- **THEN** the run says apply and archive commit only on another named branch, and starts no stage

#### Scenario: Invalid change
- **WHEN** `openspec validate add-login --strict` fails
- **THEN** the run shows its output and starts no stage

#### Scenario: Unrelated edit
- **WHEN** the current branch is `feat/other` and a file outside `openspec/changes/` is edited
- **THEN** the run names the file and starts no stage

#### Scenario: Resumed on the change's branch
- **WHEN** the current branch is `feat/add-login` and it holds uncommitted code from a stopped run of `add-login`
- **THEN** the run goes on and treats those edits as the change's own

### Requirement: Run drives the change stages from the main session
The change form SHALL start each stage with the Skill tool in the main session and SHALL NOT hand a stage to a subagent, because the stages start subagents of their own. Where this spec names `opsx:apply`, `opsx:verify` or `opsx:archive`, it means that stage, started as the requirement on finding a stage says. The run SHALL NOT implement a task by itself, and SHALL commit only as the requirements of this spec and of `code-multi-change-run` say.

#### Scenario: Stage started
- **WHEN** the run reaches the apply stage of `add-login` and `openspec-apply-change` is installed
- **THEN** it calls the Skill tool on `openspec-apply-change` with `add-login` and dispatches no task agent itself

### Requirement: Run ends with a branch summary and no PR
After archive, the change form SHALL NOT start write-pr or update-pr, push, open a PR or merge. It SHALL end with a summary of the branch: its name, its commits since `main`, the warnings and suggestions of the last verify, the fix rounds, the bullets of `decisions.md` and any file left uncommitted. It SHALL say that the next steps are the user's review and then `/jois-git:write-pr`, and that the changed run, the archive guidance and the commit rule must be installed together.

#### Scenario: Final stop
- **WHEN** archive has committed on `feat/add-login`
- **THEN** the run prints the branch summary, names `/jois-git:write-pr` as the user's step after review, and nothing has been pushed

#### Scenario: Leftover file
- **WHEN** a file that is not archive's own is still uncommitted after archive
- **THEN** the summary names it
