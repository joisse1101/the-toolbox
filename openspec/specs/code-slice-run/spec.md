# code-slice-run Specification

## Purpose
Drives one planned slice from build to an open-ready PR without the user typing each stage, so the only human stops after plan are the ones that need a person: a failure the run cannot fix and the word that pushes the PR.

## Requirements

### Requirement: Run takes one slice
The command `/jois-code:run` SHALL work on one slice and SHALL accept the same argument forms as `/jois-code:apply`. When the argument does not name exactly one slice, it SHALL ask the user with AskUserQuestion and SHALL run no stage until the user answers. An argument that starts with the word `change` SHALL NOT be read as a slice: the run SHALL follow the change form that the `code-change-run` spec defines instead.

#### Scenario: Slice form
- **WHEN** the user runs `/jois-code:run slice habits/streaks`
- **THEN** the run works on the slice `streaks` of the backlog `habits`

#### Scenario: Unclear argument
- **WHEN** the user runs `/jois-code:run habits` and the backlog has two slices with unticked tasks
- **THEN** the run lists them, asks which one, and runs no stage until the user answers

#### Scenario: Change word hands over
- **WHEN** the user runs `/jois-code:run change add-login`
- **THEN** the run looks for no slice and follows the change form for the OpenSpec change `add-login`

### Requirement: Run picks the next stage from the slice folder
Before each stage, the run SHALL read the slice folder and pick the stage by the same rules as the "Which command is next" table of the Story to Code page: fix for an open bug or quality entry of `review-comments.md`, apply for an unticked task, validate for a missing, failed or out-of-date `validation.md`, then archive for a validated slice with no `ARCHIVED.md` since the latest code commit, then the PR stage.

#### Scenario: Fresh slice
- **WHEN** the run starts on a slice whose tasks are all unticked
- **THEN** it runs apply first, then validate, then archive, then write-pr, reading the folder again before each one

#### Scenario: Resumed after a stop
- **WHEN** the run starts on a slice whose tasks are all ticked and whose `validation.md` is current with `Validated: yes`
- **THEN** it skips apply and validate and runs archive first

#### Scenario: Reduced slice ready for the PR
- **WHEN** the slice folder is reduced and the tested commit in `ARCHIVED.md` is current
- **THEN** the run goes to the PR stage

#### Scenario: Reduced slice
- **WHEN** the slice folder is reduced and code changed after the tested commit
- **THEN** the run says the slice is archived, names the restore command and runs no stage

#### Scenario: Fix before the rest
- **WHEN** triage restored the slice and `review-comments.md` holds an open quality entry
- **THEN** the run runs apply in fix mode first, because that row comes before every other

#### Scenario: Only the ticks were committed after validation
- **WHEN** every task is ticked, `validation.md` says `Validated: yes`, and the only commit after its tested commit changes the slice's `tasks.md`
- **THEN** the run does not validate again and runs archive

### Requirement: Run drives the stages from the main session
The run SHALL start each stage with the Skill tool in the main session, passing the run mode to apply and archive. It SHALL NOT hand a stage to a subagent, because the stages start subagents of their own. It SHALL NOT implement a task, write a wiki page or commit by itself.

#### Scenario: Stage started
- **WHEN** the run reaches the apply stage
- **THEN** it calls the Skill tool on `jois-code:apply` with the slice and the run mode, and does not dispatch a task agent itself

### Requirement: Run checks the Artifact tool before a designed slice
When a task of the slice has a `Design:` line naming an artboard that the slice read script reports `no copy` for, the run SHALL check that the session can open a canvas link, with the `Artifact` tool or with `mcp__claude-artifacts__read_file`, before the first stage. Without either, the run SHALL stop before any stage, name the artboards with no copy, and say that apply and validate need a tool to open them, so the run needs an interactive session or a fresh run of plan to save the copies.

#### Scenario: Headless session
- **WHEN** the run starts in a session with neither the `Artifact` tool nor `mcp__claude-artifacts__read_file` on a slice with a `Design:` artboard that has no copy
- **THEN** it runs no stage, names that artboard and says why

#### Scenario: Replacement tools only
- **WHEN** the run starts in a session that has `mcp__claude-artifacts__read_file` and no `Artifact` tool, on a slice with a `Design:` artboard that has no copy
- **THEN** the run does not stop for a missing tool and starts its first stage

#### Scenario: Every artboard has a copy
- **WHEN** the run starts in a session with neither tool and every `Design:` artboard of the slice has a copy
- **THEN** the run does not require either tool and starts its first stage

#### Scenario: Backend-only slice
- **WHEN** no task of the slice has a `Design:` line
- **THEN** the run does not require either tool

### Requirement: Run fixes failed claims for at most two rounds
When validate reports a `not met` claim, the run SHALL start apply in fix mode and then validate again. A fix round started for open review comments SHALL count in the same total. It SHALL do at most two fix rounds per run, whatever started them. When a claim is still `not met`, or a bug or quality entry is still `open`, after the second round, the run SHALL stop and name each such claim or entry with its evidence.

#### Scenario: Fixed in one round
- **WHEN** the first validate reports one `not met` claim and the validate after one fix round reports every claim `met`
- **THEN** the run goes on to archive and records the fix round in the decision log

#### Scenario: Still failing after two rounds
- **WHEN** a claim is still `not met` after two fix rounds
- **THEN** the run stops before archive and names the claim and its evidence

#### Scenario: Rounds from review count
- **WHEN** one fix round was spent on a `not met` claim and one on an open review comment, and a bug entry is still `open`
- **THEN** the run starts no third round, stops, and names the entry with its evidence

### Requirement: Run stops where a person is needed
The run SHALL stop and name the reason when: the slice is stale, a claim is `could not test`, a stage reports `blocked:` or fails, a stage asks a question the run has no default for, a story-change entry of review is pending, or write-pr or update-pr reaches its confirmation word. A stop SHALL leave the slice folder as the stages left it, so a later run resumes from it.

#### Scenario: Stale slice
- **WHEN** a stage reports that the slice is stale
- **THEN** the run stops, names the stories, and says the slice must be redrawn with `jois-story-plan`

#### Scenario: Could not test
- **WHEN** validate reports a claim as `could not test`
- **THEN** the run stops before archive and names the claim and the reason validate gave

#### Scenario: Final stop
- **WHEN** write-pr or update-pr shows its result and names its confirmation word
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
The run SHALL NOT run `git push`, open a PR or merge one by itself. Pushing and opening or refreshing the PR SHALL happen only inside write-pr or update-pr, after the user types that command's confirmation word.

#### Scenario: Branch ready
- **WHEN** archive has committed and write-pr has shown the PRs
- **THEN** nothing has been pushed until the user types the word

#### Scenario: Refresh ready
- **WHEN** archive has committed after a fix and update-pr has shown the refresh
- **THEN** nothing has been pushed until the user types the word

### Requirement: Run fixes open review comments first
Before it picks any other stage, the run SHALL read `review-comments.md` in the slice folder when it exists. When the file holds an entry of class bug or quality with the status `open`, and fewer than two fix rounds are done in this run, the run SHALL start `/jois-code:apply` in fix mode. After the fix commit it SHALL go on through validate and archive, with the entries marked `fixed` by apply. A story-change entry and a new-scope entry SHALL NOT start a fix.

#### Scenario: Open bug comment
- **WHEN** the run starts on a slice whose `review-comments.md` holds one `open` bug entry and the slice is archived
- **THEN** it starts apply in fix mode first, then validate, then archive

#### Scenario: Only new scope
- **WHEN** `review-comments.md` holds one entry of class new scope with the status `proposed` and no open bug or quality entry
- **THEN** the run starts no fix and picks the stage from the rest of the folder

#### Scenario: No file
- **WHEN** the slice folder holds no `review-comments.md`
- **THEN** the run picks the stage as it did before this change

### Requirement: Run refreshes the open PR instead of opening one
When the slice folder holds `review-comments.md`, the PR stage of the run SHALL start `jois-git:update-pr` and not `jois-git:write-pr`. When update-pr reports that the branch has no open PR, the run SHALL start `jois-git:write-pr` instead. The run SHALL stop at the confirmation word of either command and SHALL push nothing itself.

#### Scenario: PR exists
- **WHEN** the run reaches the PR stage and `review-comments.md` is in the slice folder
- **THEN** it starts `jois-git:update-pr` and stops at its confirmation word

#### Scenario: Closed PR
- **WHEN** update-pr reports that the branch has no open PR
- **THEN** the run starts `jois-git:write-pr` and stops at its confirmation word

### Requirement: Run stops on a story change from review
The run SHALL stop and name the entry when `review-comments.md` holds an entry of class story change with the status `open` or `proposed`, and SHALL say the slice must be redrawn with `jois-story-plan` once the superseding story is accepted, then `/jois-code:triage` run again. It SHALL start no fix while such an entry is pending, because the code would be built for stories that are about to change.

#### Scenario: Story change pending
- **WHEN** the file holds a story-change entry with the status `proposed` and an `open` bug entry
- **THEN** the run starts no stage, names the story-change entry and says to plan again

### Requirement: Changes word is not a slice
An argument of `/jois-code:run` that starts with the word `changes` SHALL NOT be read as a slice. The run SHALL name `/jois-code:take-it-away changes` with the same names, and SHALL start nothing.

#### Scenario: Changes word hands over
- **WHEN** the user runs `/jois-code:run changes add-a add-b`
- **THEN** the run looks for no slice, prints `/jois-code:take-it-away changes add-a add-b` and starts nothing

### Requirement: Run goes to the PR stage from a reduced slice
For a reduced slice whose `ARCHIVED.md` names a current tested commit, the run SHALL start the PR stage: update-pr, or write-pr when the branch has no open PR. With an older tested commit it SHALL run no stage.

#### Scenario: No open PR yet
- **WHEN** the slice is reduced, its tested commit is current and the branch has no open PR
- **THEN** the run starts write-pr

### Requirement: Run can end before the PR stage
With `--no-pr` after the slice, `/jois-code:run slice` SHALL end when the slice is archived, its tested commit is current and nothing of it is uncommitted. It SHALL start neither write-pr nor update-pr. Its last line SHALL be `Ready: <backlog>/<slice>`.

#### Scenario: Slice archived
- **WHEN** archive has committed in a run with `--no-pr`
- **THEN** the run prints `Ready: habits/streaks` and starts no PR stage

#### Scenario: Already reduced
- **WHEN** the run starts with `--no-pr` on a reduced slice whose tested commit is current
- **THEN** it runs no stage and prints the `Ready:` line

#### Scenario: Without the flag
- **WHEN** the run starts without `--no-pr`
- **THEN** it goes on to the PR stage as before

### Requirement: Run asks nothing with --no-pr
With `--no-pr` the run SHALL NOT wait for an answer. A question that has no run-mode default and no answer in the slice's `decisions.md` SHALL be a stop. At any stop its last line SHALL be `Blocked at <stage>: <reason or question>`.

#### Scenario: Question with no default
- **WHEN** a stage asks a question that has no default
- **THEN** the run ends with `Blocked at apply:` and the question, and does not wait

#### Scenario: Answered beforehand
- **WHEN** `decisions.md` holds the user's answer to that question
- **THEN** the run uses the answer and goes on

### Requirement: Run stops when the PR stage cannot sync the branch
When write-pr or update-pr stops on a rebase conflict, on uncommitted changes or on a failed test run, the run SHALL stop, show what that command reported, and start no fix round. Running it again SHALL start at the stage the slice folder shows.

#### Scenario: Conflict in the PR stage
- **WHEN** the run reaches write-pr and the rebase conflicts
- **THEN** the run stops, names the conflicting files and starts no other stage

#### Scenario: Tests fail after the rebase
- **WHEN** the tests that write-pr runs after its rebase fail
- **THEN** the run stops, shows the failing output and does not start apply in fix mode

### Requirement: Run accepts a record after an unchanged rebase
The run SHALL count the tested commit of a slice as current after the PR stage rebased the branch, when the rebase left the commits up to and including it unchanged and only paths that change no code were committed after it. Otherwise the record SHALL be out of date, as for any other code change.

#### Scenario: Run again after the rebase
- **WHEN** write-pr rebased the branch of a reduced slice without changing a commit, the user did not type the word, and the run starts again
- **THEN** the run goes to the PR stage and does not say that the slice must be restored

#### Scenario: Commit changed by hand
- **WHEN** the tested commit was amended with a code change
- **THEN** the record is out of date
