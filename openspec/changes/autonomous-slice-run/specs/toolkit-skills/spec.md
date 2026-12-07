# Spec Delta

## ADDED Requirements

### Requirement: PR body carries the run's decisions
When a slice of the branch holds `decisions.md`, `/jois-git:write-pr` and `/jois-git:update-pr` SHALL add a "Decisions made without review" subsection to the PR body, with one bullet per entry naming the stage, the choice and the reason. A branch whose slices hold no `decisions.md` SHALL get no such subsection.

#### Scenario: Run made choices
- **WHEN** the branch's slice holds a `decisions.md` with two entries from archive
- **THEN** the PR body has the subsection with those two entries

#### Scenario: No decisions
- **WHEN** no slice of the branch holds `decisions.md`
- **THEN** the PR body has no "Decisions made without review" subsection

### Requirement: PR body states the slice's scope
For each slice of the branch that still holds `UC-<slice>.md`, the PR body SHALL have a "Scope" subsection listing each story by Title with its acceptance criteria ids as in scope. It SHALL list as out of scope the slice's open questions and the non-functional and security rules that no task's `Verify:` line names.

#### Scenario: Slice with an uncovered rule
- **WHEN** the slice has two stories and one security rule that no `Verify:` line names
- **THEN** the Scope subsection lists both stories with their AC ids as in scope and that rule as out of scope

#### Scenario: Reduced slice
- **WHEN** the slice folder holds only `ARCHIVED.md` and `source.json`
- **THEN** the Scope subsection lists the story Titles from `ARCHIVED.md` and no out-of-scope list

### Requirement: Apply has a run mode
When `/jois-code:run` starts `/jois-code:apply`, apply SHALL keep uncommitted edits from a stopped run as the starting point without asking, and SHALL record that choice in the slice's `decisions.md`. Every other question and every stop of apply SHALL stay as when the user starts it.

#### Scenario: Earlier edits in run mode
- **WHEN** apply in run mode finds edited files and a pending group
- **THEN** it keeps the edits, dispatches the group, and `decisions.md` names the files and the group

#### Scenario: Started by the user
- **WHEN** the user starts apply and it finds edited files and a pending group
- **THEN** it asks once whether to keep the edits, as before

### Requirement: Apply has a fix mode
Apply SHALL accept a fix mode that reads the `not met` claims of the slice's current `validation.md` and hands them to `task-applier` as one fix group, each claim with its source task and evidence. It SHALL review the fix, run the slice's test task once, and commit the fix by the same conditions as a group. It SHALL NOT untick or edit a task line.

#### Scenario: One claim not met
- **WHEN** apply runs in fix mode and `validation.md` has one `not met` claim from task `T-streaks-reset`
- **THEN** it dispatches one fix group with that claim, its task and its evidence, runs the test task, and commits the fix on a feature branch

#### Scenario: Nothing to fix
- **WHEN** apply runs in fix mode and `validation.md` has no `not met` claim
- **THEN** it dispatches nothing and says there is nothing to fix

#### Scenario: Validation out of date
- **WHEN** apply runs in fix mode and the tested commit of `validation.md` is not current
- **THEN** it dispatches nothing and says to validate first

## MODIFIED Requirements

### Requirement: Write-PR command
The toolkit SHALL include a command `jois-git:write-pr`, the single file
`toolkit/commands/jois-git/write-pr.md`, that opens pull requests on GitHub or merge requests on GitLab
for the commits on the current branch. It SHALL NOT declare `disable-model-invocation: true`, so
`/jois-code:run` can start it with the Skill tool. It SHALL still push and open nothing before the user
types its confirmation word, whoever started it. The file SHALL carry the PR guidelines, the PR template
and the verification rules inside it and SHALL be complete when copied by hand. The toolkit SHALL NOT also
ship a `write-pr` skill. The command SHALL NOT use the default branch as the head of a PR. The
requirements below that say "the skill" apply to this command.

#### Scenario: Started by the run command
- **WHEN** `/jois-code:run` reaches the PR stage
- **THEN** it can start `jois-git:write-pr` with the Skill tool, and the command stops at its confirmation word

#### Scenario: Not offered unprompted
- **WHEN** a session starts with the command installed and the user has not asked for a PR
- **THEN** Claude SHALL NOT start it on its own, except as the PR stage of `/jois-code:run`

#### Scenario: Refuses the default branch
- **WHEN** the command is invoked while on `main` and `main` has no commits beyond `origin/main`
- **THEN** it SHALL open no PR and SHALL say that there are no commits to open a PR for

#### Scenario: Default branch is never a PR head
- **WHEN** the command opens PRs from commits made on `main`
- **THEN** every PR head SHALL be a new branch and none SHALL be `main`

#### Scenario: Single entry point
- **WHEN** the toolkit is installed
- **THEN** `/jois-git:write-pr` SHALL exist and no `write-pr` skill SHALL be copied from the toolkit

### Requirement: Commands are hidden from the session context
Every command file under `toolkit/commands/` SHALL declare `disable-model-invocation: true` in its
frontmatter, so its description is not loaded into a new session's skill listing while the user can
still invoke it by name. The one exception is a command that another command starts with the Skill tool,
which the Skill tool refuses while the flag is set: `jois-code:validate`, `jois-code:review`,
`jois-code:apply`, `jois-code:archive` and `jois-git:write-pr`. The docs check SHALL hold that list in one
place. Skills SHALL NOT be given this flag by this requirement, and the `/opsx:*` commands generated by
`openspec` are not covered. The docs check SHALL fail and name any other command file without the flag.

#### Scenario: Command is hidden but runnable
- **WHEN** a new session starts with the commands installed
- **THEN** no description of a command outside the exception list SHALL appear in `/context`, and typing `/jois-git:stage` SHALL still run it

#### Scenario: Flag is missing
- **WHEN** a command file under `toolkit/commands/` outside the exception list lacks the flag
- **THEN** the docs check SHALL fail and name the file

#### Scenario: Stage commands of the run
- **WHEN** the docs check reads `apply.md`, `archive.md` and `write-pr.md`
- **THEN** it SHALL NOT require the flag on them, and `/jois-code:run` itself SHALL still carry it

## RENAMED Requirements

- FROM: `### Requirement: Manual-only PR skill`
- TO: `### Requirement: Write-PR command`
