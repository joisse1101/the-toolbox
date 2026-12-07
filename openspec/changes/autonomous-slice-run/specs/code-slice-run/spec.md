# Spec Delta

## Purpose

Drives one planned slice from build to an open-ready PR without the user typing each stage, so the only human stops after plan are the ones that need a person: a failure the run cannot fix and the word that pushes the PR.

## ADDED Requirements

### Requirement: Run takes one slice
The command `/jois-code:run` SHALL work on one slice and SHALL accept the same argument forms as `/jois-code:apply`. When the argument does not name exactly one slice, it SHALL ask the user with AskUserQuestion and SHALL run no stage until the user answers.

#### Scenario: Slice form
- **WHEN** the user runs `/jois-code:run slice habits/streaks`
- **THEN** the run works on the slice `streaks` of the backlog `habits`

#### Scenario: Unclear argument
- **WHEN** the user runs `/jois-code:run habits` and the backlog has two slices with unticked tasks
- **THEN** the run lists them, asks which one, and runs no stage until the user answers

### Requirement: Run picks the next stage from the slice folder
Before each stage, the run SHALL read the slice folder and pick the stage by the same rules as the "Which command is next" table of the Story to Code page: apply for an unticked task, validate for a missing, failed or out-of-date `validation.md`, archive for a validated slice with no `ARCHIVED.md` since the latest code commit, and write-pr after that.

#### Scenario: Fresh slice
- **WHEN** the run starts on a slice whose tasks are all unticked
- **THEN** it runs apply first, then validate, then archive, then write-pr, reading the folder again before each one

#### Scenario: Resumed after a stop
- **WHEN** the run starts on a slice whose tasks are all ticked and whose `validation.md` is current with `Validated: yes`
- **THEN** it skips apply and validate and runs archive first

#### Scenario: Reduced slice
- **WHEN** the slice folder holds only `ARCHIVED.md` and `source.json`
- **THEN** the run says the slice is archived and runs no stage

### Requirement: Run drives the stages from the main session
The run SHALL start each stage with the Skill tool in the main session, passing the run mode to apply and archive. It SHALL NOT hand a stage to a subagent, because the stages start subagents of their own. It SHALL NOT implement a task, write a wiki page or commit by itself.

#### Scenario: Stage started
- **WHEN** the run reaches the apply stage
- **THEN** it calls the Skill tool on `jois-code:apply` with the slice and the run mode, and does not dispatch a task agent itself

### Requirement: Run checks the Artifact tool before a designed slice
When a task of the slice has a `Design:` line, the run SHALL check that the session has the Artifact tool before the first stage. Without it, the run SHALL stop before any stage and say that apply and validate need the tool to open the artboards, so the run needs an interactive session.

#### Scenario: Headless session
- **WHEN** the run starts in a session without the Artifact tool on a slice with `Design:` lines
- **THEN** it runs no stage and says why

#### Scenario: Backend-only slice
- **WHEN** no task of the slice has a `Design:` line
- **THEN** the run does not require the Artifact tool

### Requirement: Run fixes failed claims for at most two rounds
When validate reports a `not met` claim, the run SHALL start apply in fix mode and then validate again. It SHALL do at most two fix rounds per run. When a claim is still `not met` after the second round, the run SHALL stop and name each such claim with its evidence.

#### Scenario: Fixed in one round
- **WHEN** the first validate reports one `not met` claim and the validate after one fix round reports every claim `met`
- **THEN** the run goes on to archive and records the fix round in the decision log

#### Scenario: Still failing after two rounds
- **WHEN** a claim is still `not met` after two fix rounds
- **THEN** the run stops before archive and names the claim and its evidence

### Requirement: Run stops where a person is needed
The run SHALL stop and name the reason when: the slice is stale, a claim is `could not test`, a stage reports `blocked:` or fails, a stage asks a question the run has no default for, or write-pr reaches its confirmation word. A stop SHALL leave the slice folder as the stages left it, so a later run resumes from it.

#### Scenario: Stale slice
- **WHEN** a stage reports that the slice is stale
- **THEN** the run stops, names the stories, and says the slice must be redrawn with `jois-story-plan`

#### Scenario: Could not test
- **WHEN** validate reports a claim as `could not test`
- **THEN** the run stops before archive and names the claim and the reason validate gave

#### Scenario: Final stop
- **WHEN** write-pr shows the PRs and names its confirmation word
- **THEN** the run ends its turn there and pushes nothing

### Requirement: Run answers only the listed questions
The run SHALL answer a stage's question itself only for the defaults its stages define for the run mode: apply keeps earlier edits after a stopped run, and archive approves its own map and diffs and keeps the known limits in `ARCHIVED.md`. Every other question SHALL go to the user.

#### Scenario: Earlier edits found
- **WHEN** apply in run mode finds uncommitted edits from a stopped run
- **THEN** it keeps them as the starting point without asking and records that in the decision log

#### Scenario: Question with no default
- **WHEN** a stage asks which of two slices to use
- **THEN** the run leaves the question to the user

### Requirement: Run keeps a decision log
The run and the stages in run mode SHALL append one entry to `decisions.md` in the slice folder for each choice made where a stage would have asked the user. Each entry SHALL name the stage, the question that was skipped, the choice and the reason. The run SHALL write no other file.

#### Scenario: Archive placement
- **WHEN** archive in run mode puts a slice's behaviour into an existing `design.md`
- **THEN** `decisions.md` has an entry naming archive, the map question, the page chosen and why

#### Scenario: Nothing decided
- **WHEN** the run made no choice in place of the user
- **THEN** `decisions.md` is not created

### Requirement: Run never pushes or merges
The run SHALL NOT run `git push`, open a PR or merge one by itself. Pushing and opening the PR SHALL happen only inside write-pr, after the user types write-pr's confirmation word.

#### Scenario: Branch ready
- **WHEN** archive has committed and write-pr has shown the PRs
- **THEN** nothing has been pushed until the user types the word
