# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Validate takes its intent from a slice or a PR`
- TO: `### Requirement: Validate takes its intent from a slice, an OpenSpec change or a PR`

## MODIFIED Requirements

### Requirement: Validate takes its intent from a slice, an OpenSpec change or a PR
The command `/jois-code:validate` SHALL accept `slice <backlog>/<slice>`, `change <name>` or a PR number, and SHALL NOT guess between them. An argument that is none of them SHALL be refused with a request for one of the three forms.

#### Scenario: Slice form
- **WHEN** the user runs `/jois-code:validate slice iam/login`
- **THEN** the claims come from the tasks and the stories of that slice

#### Scenario: Change form
- **WHEN** the user runs `/jois-code:validate change add-login`
- **THEN** the claims come from the spec deltas of the OpenSpec change `add-login`

#### Scenario: PR form
- **WHEN** the user runs `/jois-code:validate 123`
- **THEN** the claims come from the description of PR 123 and the issue it links

#### Scenario: Unclear argument
- **WHEN** the user runs `/jois-code:validate login`
- **THEN** the command asks for `slice <backlog>/<slice>`, `change <name>` or a PR number and tests nothing, also when a change named `login` exists

### Requirement: Validate changes nothing outside its checkout
Validate SHALL NOT edit the code under test, SHALL NOT commit or push, and SHALL NOT write to GitHub. Its only write outside the throwaway checkout SHALL be the result file of a slice run or a change run.

#### Scenario: A failing claim
- **WHEN** a claim is `not met`
- **THEN** validate reports it and leaves the code as it was

#### Scenario: A change run ends
- **WHEN** a change run ends
- **THEN** the only file validate added or changed outside the checkout is `validation.md` in the change's folder, and it is not staged

### Requirement: Validate can be started by the review command
`/jois-code:validate` SHALL be startable by `/jois-code:review`, and SHALL apply every rule it has when started that way. The review command SHALL NOT answer a question that validate puts to the user, including the confirmation before it runs a PR that is not the user's own.

#### Scenario: Someone else's PR through review
- **WHEN** the review command starts validate for a PR whose author is not the user
- **THEN** validate asks the user for a yes, with the statement that a checkout is not a sandbox, and runs nothing before it

#### Scenario: Same result as a direct run
- **WHEN** the review command starts validate for a slice, an OpenSpec change or a PR
- **THEN** validate writes the same result file, or no file, as a direct run of the same form

## ADDED Requirements

### Requirement: Claims of an OpenSpec change
For an OpenSpec change, validate SHALL build one claim per scenario under an added or modified requirement of the change's spec deltas, and one claim per removed requirement, stating that the removed behaviour is gone. Each claim SHALL name its capability, requirement and scenario. A renamed requirement alone SHALL give no claim. Validate SHALL print the whole claim list before any test.

#### Scenario: Modified requirement
- **WHEN** a delta modifies a requirement and lists four scenarios, one of them new
- **THEN** validate lists four claims, because an unchanged scenario of a modified requirement can break too

#### Scenario: Removed requirement
- **WHEN** a delta removes the requirement "Legacy export"
- **THEN** validate lists one claim that the legacy export is gone, with that requirement as its source

#### Scenario: Change without specs
- **WHEN** the change declares `skip_specs` in its `.openspec.yaml`
- **THEN** validate says the change has no scenarios to test, tests nothing and writes no file

### Requirement: A change that is not ready is not tested
Validate SHALL test nothing and write no file when the named change is not an active change of the project, when it fails `openspec validate --strict`, or when the `openspec` CLI cannot run. It SHALL say which of these holds.

#### Scenario: Unknown change
- **WHEN** no active change has the given name
- **THEN** validate says so, lists the active changes and picks none of them itself

#### Scenario: Archived change
- **WHEN** the name matches only a folder in the change archive
- **THEN** validate says the change is archived and tests nothing

#### Scenario: Malformed deltas
- **WHEN** `openspec validate --strict` reports a problem in the change
- **THEN** validate shows the problem and tests nothing

### Requirement: Uncommitted code is named in a change run
A change run tests the current commit. When files outside the change's folder have uncommitted edits, or are new and not ignored by git, validate SHALL name them and say that they are not part of the test, and SHALL go on.

#### Scenario: Edited source file
- **WHEN** a source file has an uncommitted edit at the start of a change run
- **THEN** the output and the report name the file and say that the run tested the last commit without that edit

#### Scenario: New source file
- **WHEN** a new source file has not been committed at the start of a change run
- **THEN** the output and the report name the file and say that the run tested the last commit without it

### Requirement: A scenario that only instructs Claude is never met by its wording
In a change run, some scenarios describe behaviour that exists only as instructions to Claude in a command, skill, rule or agent file. Such a claim SHALL be `not met` when the instruction is missing or contradicts the scenario. Otherwise it SHALL be `could not test`, with the file and line of the instruction and the reason that only a live session shows the behaviour. A passing test that only matches the file's words SHALL NOT make it `met`.

#### Scenario: Instruction present
- **WHEN** a scenario says a command asks before it posts, and the command file says so
- **THEN** the claim is `could not test`, with the file and line that hold the instruction

#### Scenario: Instruction missing
- **WHEN** a scenario says a command asks before it posts, and the command file says nothing about asking
- **THEN** the claim is `not met`, with the file that was read as evidence

#### Scenario: Behaviour in a script
- **WHEN** the scenario's behaviour is carried out by a script the command runs
- **THEN** the claim is tested by running the script or its tests, and it can be `met`

### Requirement: A removed requirement is checked by its absence
In a change run, a claim that a removed behaviour is gone SHALL be `met` when a search of the code finds it gone, with the search and the places searched as evidence, and `not met` when it is still there, with the file and line. This SHALL also hold when the removed behaviour was an instruction to Claude.

#### Scenario: Removed instruction is gone
- **WHEN** a delta removes a requirement that a command file tells Claude to print a tip, and the file no longer says so
- **THEN** the claim is `met`, with the search as evidence

#### Scenario: Removed behaviour is still there
- **WHEN** a delta removes a function and the code still exports it
- **THEN** the claim is `not met`, with the file and line

### Requirement: Claims that need only reading are always checked
In a change run, a claim about an instruction to Claude or a removed requirement SHALL be checked by reading the files, also when the project has no test command.

#### Scenario: Project without tests
- **WHEN** the project documents no test command and the instruction a scenario needs is missing
- **THEN** the claim is `not met`, and not `could not test` for lack of a test command

### Requirement: Large change runs are split
A change run SHALL give no test agent more than 15 claims, and no more than 7 user-interface claims, so that an agent does not reach its turn limit with claims untested.

#### Scenario: Forty backend scenarios
- **WHEN** a change has 40 backend claims
- **THEN** they go to three agents, with at most 15 claims each

### Requirement: Result file of a change run
A change run that tested its claims SHALL write `validation.md` into the change's folder and overwrite an earlier one. The file SHALL hold the run kind, date, tested commit, the `Validated:` value, the count of each verdict, and one row per claim with its verdict and evidence. Paths in it SHALL be relative to the repo root, because the change's folder is tracked by git. Validate SHALL NOT stage the file.

#### Scenario: Run completed
- **WHEN** a change run ends with 12 claims met and 3 that could not be tested
- **THEN** `validation.md` in the change's folder holds both counts and all 15 rows

#### Scenario: Evidence with a machine path
- **WHEN** a command's output names a file by its absolute path on the user's machine
- **THEN** the result file gives the path relative to the repo root, and no user name

### Requirement: Untested claims are counted by cause
The result file and the report of a change run SHALL count the `could not test` claims that need a live session apart from those left untested for another reason, such as a failed install, a stopped agent or an external system.

#### Scenario: Mixed causes
- **WHEN** three claims need a live session and two were left by an agent that reached its turn limit
- **THEN** the result file gives the counts 3 and 2 apart

### Requirement: What counts as validated for a change
The `Validated:` value of a change run SHALL be `yes` when every claim is `met`, `no` when any claim is `not met`, and `partly` when no claim is `not met` and at least one is `could not test`. The report SHALL list every `could not test` claim with its reason as left for the user to check, and SHALL NOT call a `partly` result validated.

#### Scenario: Only untestable claims are left
- **WHEN** a run ends with no `not met` claim and three `could not test` claims
- **THEN** the value is `partly`, and the report lists the three claims for the user to check by hand

#### Scenario: A check broke
- **WHEN** a run ends as `partly` and a claim is `could not test` because an agent stopped or an install failed
- **THEN** the report names those claims apart and points to a new run before archive

#### Scenario: One claim fails
- **WHEN** a run ends with one `not met` claim and three `could not test` claims
- **THEN** the value is `no`, and the report says to add a task for each `not met` claim and then apply the change again
