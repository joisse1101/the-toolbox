# code-change-run Specification

## Purpose
Drives one OpenSpec change from apply through OpenSpec's own verify, fix rounds and archive to a committed branch that is ready for review, so the user types one command and stops only where a person is needed, and still reviews the branch and opens the PR.

## Requirements

### Requirement: Run takes one OpenSpec change
The command `/jois-code:run change <name>` SHALL work on the one OpenSpec change `<name>` in `openspec/changes/`. The word `change` SHALL be required, so a bare word stays a slice name. When `change` has no name after it, the run SHALL list the active changes and ask which one with AskUserQuestion, and SHALL run no stage until the user answers.

#### Scenario: Change form
- **WHEN** the user runs `/jois-code:run change add-login`
- **THEN** the run works on the OpenSpec change `add-login`

#### Scenario: Change word alone
- **WHEN** the user runs `/jois-code:run change` and two changes are active
- **THEN** the run lists both, asks which one, and runs no stage until the user answers

#### Scenario: Bare word is a slice
- **WHEN** the user runs `/jois-code:run add-login` and a change named `add-login` exists
- **THEN** the run reads `add-login` as a slice name, as the slice form says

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

### Requirement: Run needs the OpenSpec stages installed
Before the first stage, the change form SHALL stop when the apply, verify or archive stage is not installed, as the requirement on finding a stage defines it. For a missing verify it SHALL say to add verify in `openspec config profile` and then to run `openspec update` from a folder that holds `openspec/`. The run SHALL NOT run either command or change the user's OpenSpec settings.

#### Scenario: Verify not installed
- **WHEN** the session's skill list names neither `openspec-verify-change` nor `opsx:verify`
- **THEN** the run names `openspec config profile` and `openspec update`, starts no stage, and runs neither command

### Requirement: Run picks the next stage from the change folder
Before each stage, the change form SHALL read the change folder again and pick the stage from it: `opsx:apply` for an unticked task, `opsx:verify` when every task is ticked, `opsx:archive` after a verify of this run with no CRITICAL issue, and the final summary once the change is under `openspec/changes/archive/`.

#### Scenario: Fresh change
- **WHEN** the run starts on a change whose tasks are all unticked
- **THEN** it runs `opsx:apply`, then `opsx:verify`, then `opsx:archive`, then prints the final summary, reading the folder again before each one

#### Scenario: Resumed after a stop
- **WHEN** the run starts on a change whose tasks are all ticked
- **THEN** it skips apply and runs `opsx:verify` first, because verify writes no file that would show an earlier pass

#### Scenario: Already archived on this branch
- **WHEN** the run starts and the change is under `openspec/changes/archive/` with its archive commit on the current branch
- **THEN** it starts no stage and prints the final summary

### Requirement: Run drives the change stages from the main session
The change form SHALL start each stage with the Skill tool in the main session and SHALL NOT hand a stage to a subagent, because the stages start subagents of their own. Where this spec names `opsx:apply`, `opsx:verify` or `opsx:archive`, it means that stage, started as the requirement on finding a stage says. The run SHALL NOT implement a task by itself, and SHALL commit only as the requirements of this spec and of `code-multi-change-run` say.

#### Scenario: Stage started
- **WHEN** the run reaches the apply stage of `add-login` and `openspec-apply-change` is installed
- **THEN** it calls the Skill tool on `openspec-apply-change` with `add-login` and dispatches no task agent itself

### Requirement: Run turns critical verify issues into fix tasks
When `opsx:verify` reports a CRITICAL issue, the change form SHALL append a new group to the change's `tasks.md`, with one unticked task per CRITICAL issue that names the issue and its file, and a last task that runs the project's test commands. It SHALL then start `opsx:apply` and `opsx:verify` again. Warnings and suggestions SHALL NOT become tasks.

#### Scenario: Fixed in one round
- **WHEN** the first verify reports one CRITICAL issue and the verify after one fix round reports none
- **THEN** `tasks.md` holds a fix group with one task for that issue, and the run goes on to archive

#### Scenario: Warning only
- **WHEN** verify reports one WARNING and no CRITICAL issue
- **THEN** the run adds no task, goes on to archive and lists the warning in the final summary

### Requirement: Run stops after two fix rounds
The change form SHALL do at most two fix rounds per run. When verify still reports a CRITICAL issue after the second round, the run SHALL stop before archive and name each such issue.

#### Scenario: Still critical after two rounds
- **WHEN** verify still reports a CRITICAL issue after two fix rounds
- **THEN** the run stops before archive, names the issue and says the user decides whether the spec or the code is wrong

### Requirement: Run archives without asking
The change form SHALL start `opsx:archive` with the change name followed by the word `run`. In run mode archive SHALL sync the delta specs into the main specs without asking, archive the change, and commit the archive without the confirmation word on a branch other than `main` or `master`. Every check that archive's guidance defines, such as the docs check, SHALL still apply, and a failed check SHALL stop the run.

#### Scenario: Archive committed
- **WHEN** verify reported no CRITICAL issue on branch `feat/add-login`
- **THEN** archive syncs the specs, moves the change under `openspec/changes/archive/` and commits it, and no confirmation word is asked

#### Scenario: Docs check fails
- **WHEN** archive's docs check reports a missing wiki page
- **THEN** archive archives nothing and the run stops and names the page

### Requirement: Run logs its choices in the change folder
The change form SHALL append one bullet to `openspec/changes/<name>/decisions.md` for each choice it makes in place of the user, in the format `- <stage>: <question> | <options> | <choice> | <reason>`. A fix round SHALL be logged with its round number, the CRITICAL issues and the short commit hash. The run SHALL create the file only for the first bullet and SHALL keep earlier bullets. Besides `decisions.md`, it SHALL write only the fix groups it appends to the change's `tasks.md`.

#### Scenario: Fix round logged
- **WHEN** the run starts fix round 1 for two CRITICAL issues
- **THEN** `decisions.md` holds a `run:` bullet that names round 1, both issues and the commit

#### Scenario: Nothing decided
- **WHEN** the run made no choice in place of the user
- **THEN** no `decisions.md` is written

### Requirement: Run stops where a person is needed
The change form SHALL stop and name the reason when: a check before the first stage fails, a stage reports `blocked:` or fails, a stage asks a question the run has no default for, or a CRITICAL issue is left after two fix rounds. A stop SHALL leave the change folder as the stages left it, so running the command again resumes from it. A question a stage asks SHALL go to the user, except the answers archive's run mode defines.

#### Scenario: Apply blocked
- **WHEN** `opsx:apply` reports that a task is blocked
- **THEN** the run stops, shows the blocked task and runs neither verify nor archive

#### Scenario: Question with no default
- **WHEN** `opsx:apply` asks the user to choose between two approaches
- **THEN** the run leaves the question to the user and waits

### Requirement: Run ends with a branch summary and no PR
After archive, the change form SHALL NOT start write-pr or update-pr, push, open a PR or merge. It SHALL end with a summary of the branch: its name, its commits since `main`, the warnings and suggestions of the last verify, the fix rounds, the bullets of `decisions.md` and any file left uncommitted. It SHALL say that the next steps are the user's review and then `/jois-git:write-pr`, and that the changed run, the archive guidance and the commit rule must be installed together.

#### Scenario: Final stop
- **WHEN** archive has committed on `feat/add-login`
- **THEN** the run prints the branch summary, names `/jois-git:write-pr` as the user's step after review, and nothing has been pushed

#### Scenario: Leftover file
- **WHEN** a file that is not archive's own is still uncommitted after archive
- **THEN** the summary names it

### Requirement: Run finds each stage as an OpenSpec 2 skill or an OpenSpec 1 command
A stage SHALL count as installed when the session's list of available skills names its OpenSpec 2 skill `openspec-<stage>-change` or its OpenSpec 1 command `opsx:<stage>`. The run SHALL read no file to decide this. It SHALL start the skill when the list names it, and the command only when the list names the command alone.

#### Scenario: Reads outside the project blocked
- **WHEN** the session's skill list names `openspec-verify-change` and the user's settings block reads outside the project
- **THEN** the run counts verify as installed without reading any file

#### Scenario: Both installed
- **WHEN** the skill list names both `openspec-verify-change` and `opsx:verify`
- **THEN** the run starts `openspec-verify-change`

#### Scenario: OpenSpec 1 only
- **WHEN** the skill list names `opsx:archive` and no `openspec-archive-change`
- **THEN** the run starts `opsx:archive` with the argument `<name> run`

### Requirement: Run suggests an Opus session once
At the start of the change form, the run SHALL say once that an Opus session suits it and that the command cannot set the session model. It SHALL NOT name `/advisor`, and it SHALL NOT stop or ask because of the model.

#### Scenario: Reminder shown
- **WHEN** the change form starts
- **THEN** its first message suggests an Opus session, and the run goes on to its checks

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

### Requirement: Run has an unattended change form
`/jois-code:run change <name> --unattended` SHALL ask the user nothing, neither in the run nor in a stage it started. It SHALL answer a question from a line of the change's `decisions.md` that ends with "answered by the user before the run", or from a default that run mode defines. Every other question SHALL be a stop. Without the flag, the change form SHALL work as before.

#### Scenario: Question without a default
- **WHEN** apply asks to choose between two approaches and `decisions.md` holds no answer
- **THEN** the run stops and does not wait

#### Scenario: Answer from before the run
- **WHEN** `decisions.md` holds the user's answer to that question
- **THEN** the run uses it and goes on

#### Scenario: No name
- **WHEN** the form is started with the flag and no name
- **THEN** it stops at its checks and asks nothing

### Requirement: Unattended run ends with a result line
The last line of an unattended run SHALL be `Ready: <name>` once the change is archived and nothing of it is uncommitted, and otherwise `Blocked at <stage>: <reason or question>`, where the stage is `apply`, `verify`, `archive` or `checks`. A question SHALL keep its options in the line. The run SHALL first wait for or stop every background agent that a stage started.

#### Scenario: Change archived
- **WHEN** archive has committed `add-login`
- **THEN** the last line is `Ready: add-login`

#### Scenario: Check fails
- **WHEN** the change fails `openspec validate add-login --strict`
- **THEN** the last line starts with `Blocked at checks:`

### Requirement: Unattended run records what verify left
Before archive, an unattended run SHALL log the warnings and suggestions of its last verify as one `run:` bullet in the change's `decisions.md`, because nobody reads its session. It SHALL write no such bullet when verify reported none.

#### Scenario: One warning
- **WHEN** the last verify reports one WARNING and no CRITICAL issue
- **THEN** the archived `decisions.md` names that warning
