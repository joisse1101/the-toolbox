# code-validation Specification

## Purpose

Tests whether code does what its plan or its PR says, and reports each requirement as met, not met or could not test, with evidence, so that a reviewer and the archive step can rely on the result.

## Requirements

### Requirement: Validate takes its intent from a slice or a PR
The command `/jois-code:validate` SHALL accept `slice <backlog>/<slice>` or a PR number, and SHALL NOT guess between them. A bare argument that is neither SHALL be refused with a request for one of the two forms.

#### Scenario: Slice form
- **WHEN** the user runs `/jois-code:validate slice iam/login`
- **THEN** the claims come from the tasks and the stories of that slice

#### Scenario: PR form
- **WHEN** the user runs `/jois-code:validate 123`
- **THEN** the claims come from the description of PR 123 and the issue it links

#### Scenario: Unclear argument
- **WHEN** the user runs `/jois-code:validate login`
- **THEN** the command asks for `slice <backlog>/<slice>` or a PR number and tests nothing

### Requirement: Claims of a slice
For a slice, validate SHALL build one claim per `Satisfies:` row of a task and per acceptance criterion of a story in the slice's scope, and each claim SHALL name its source. It SHALL stop and test nothing when the plan skill's stale check reports the slice as stale, missing or ambiguous.

#### Scenario: Claim from a task
- **WHEN** a task satisfies `AC-login-lockout`
- **THEN** validate lists a claim for that row, with the task as its source

#### Scenario: Stale slice
- **WHEN** the stale check reports that a story of the slice changed
- **THEN** validate names the story, points to `jois-story-plan` and tests nothing

### Requirement: Claims of a PR
For a PR, validate SHALL build its claims from the PR description and the linked issue, and SHALL work when no slice exists. When the PR links no issue, it SHALL say so and use the description alone.

#### Scenario: PR with no slice
- **WHEN** the PR is from someone else and has no slice
- **THEN** validate still lists claims and tests them

#### Scenario: PR with no linked issue
- **WHEN** the PR links no issue
- **THEN** validate says so and builds the claims from the description

### Requirement: Check one story of a slice
In the slice form the user MAY name one story ID, and validate SHALL then test only the claims that come from that story.

#### Scenario: Single story
- **WHEN** the user runs `/jois-code:validate slice iam/login <story ID>`
- **THEN** only the claims of that story are tested, and the report says the run is partial

#### Scenario: Unknown story
- **WHEN** the story ID is not in the slice's scope
- **THEN** validate names the ID, lists the stories of the slice and tests nothing

### Requirement: Verdict and evidence for every claim
Validate SHALL give each claim exactly one verdict: `met`, `not met` or `could not test`. Each verdict SHALL carry its evidence: the command and its exit code, or what the browser showed. A claim SHALL NOT be `met` without evidence, and a claim it did not test SHALL be `could not test` with the reason.

#### Scenario: Backend claim
- **WHEN** a claim is covered by a test suite
- **THEN** the verdict gives the command, its exit code and the counts line

#### Scenario: Nothing to test with
- **WHEN** no check can reach a claim
- **THEN** the verdict is `could not test` and names why

### Requirement: Testing method follows the kind of change
Validate SHALL test a user-interface claim by driving the interface with `playwright-cli`, a backend claim by running the project's own tests, and an end-to-end claim by running the flow. It SHALL take test commands only from the project's own instructions, except that in the PR form a test file the PR adds or changes counts as one when it fits the runner form those instructions document. The report SHALL mark evidence from such a file as coming from the PR.

#### Scenario: UI claim
- **WHEN** a claim says a button disables after one click
- **THEN** validate drives the page and reports what it saw

### Requirement: Result file of a slice run
After a slice run, validate SHALL write a result file into the slice folder. It SHALL record each claim, its verdict and evidence, and whether the run was full or partial. A PR run SHALL write no file and print its report only. The result file is a working file: validate SHALL say in its command file that `/jois-code:archive` copies its summary into `ARCHIVED.md` and then removes it, and validate SHALL NOT read a result file of an earlier run back.

#### Scenario: Full run
- **WHEN** a slice run tests every claim
- **THEN** the file says the run was full and lists every verdict

#### Scenario: Partial run
- **WHEN** a run names one story
- **THEN** the file says partial and lists only the claims tested

#### Scenario: PR run
- **WHEN** the target is a PR number
- **THEN** no file is written

#### Scenario: Slice already reduced by archive
- **WHEN** validate is run on a slice whose folder holds only `ARCHIVED.md` and `source.json`
- **THEN** validate says the slice is archived and its tasks are gone, and tests nothing

### Requirement: What counts as validated
A slice SHALL count as validated only when its latest full run has every claim `met`. A partial run SHALL NOT make a slice validated, and a run with any `not met` or `could not test` claim SHALL NOT either.

#### Scenario: One claim could not be tested
- **WHEN** a full run ends with one `could not test`
- **THEN** the slice is not validated

#### Scenario: Partial run only
- **WHEN** only partial runs exist
- **THEN** the slice is not validated

### Requirement: Code runs in a throwaway checkout
Validate SHALL run the code under test in a throwaway checkout under `.scratch/` and SHALL remove it at the end. It SHALL install only inside that checkout, SHALL use mock data, and SHALL stop before touching any real system, real credential or real user data.

#### Scenario: Install
- **WHEN** the code under test needs dependencies
- **THEN** they are installed inside the checkout and nowhere else

#### Scenario: Real system
- **WHEN** a claim can be tested only against a real external system
- **THEN** that claim is `could not test` and the system is not touched

### Requirement: Someone else's PR needs confirmation
Before it runs a PR whose author is not the current user, validate SHALL say that it will run code the user has not read and that a checkout is not a sandbox, and SHALL wait for the user's explicit yes. Until the yes it SHALL run only the read-only lookups of the PR and its issue, and no fetch, checkout, install or test.

#### Scenario: Foreign PR
- **WHEN** the PR author is another person
- **THEN** validate asks and runs nothing until the user says yes

### Requirement: Validate changes nothing outside its checkout
Validate SHALL NOT edit the code under test, SHALL NOT commit or push, and SHALL NOT write to GitHub. Its only write outside the throwaway checkout SHALL be the result file of a slice run.

#### Scenario: A failing claim
- **WHEN** a claim is `not met`
- **THEN** validate reports it and leaves the code as it was

### Requirement: Validate can be started by the review command
`/jois-code:validate` SHALL be startable by `/jois-code:review`, and SHALL apply every rule it has when started that way. The review command SHALL NOT answer a question that validate puts to the user, including the confirmation before it runs a PR that is not the user's own.

#### Scenario: Someone else's PR through review
- **WHEN** the review command starts validate for a PR whose author is not the user
- **THEN** validate asks the user for a yes, with the statement that a checkout is not a sandbox, and runs nothing before it

#### Scenario: Same result as a direct run
- **WHEN** the review command starts validate for a slice or a PR
- **THEN** validate writes the same result file, or no file, as a direct run of the same form

### Requirement: A claim carries its task's artboards
For a slice, a claim built from a task that has a `Design` line SHALL carry that line's artboards, so that the agent testing the claim knows which artboards show the expected screen. For each artboard the slice read script reports a copy for, the claim SHALL carry the copy's absolute path in the main checkout's slice folder, because the throwaway checkout does not hold the git-ignored copies. For an artboard with no copy, validate SHALL turn the canvas name into its link with the resolution that `read-diagrams.mjs` prints, and SHALL pass a link it cannot resolve as unresolved, never guessed.

#### Scenario: Claim from a screen task
- **WHEN** a task with a `Design` line naming two artboards satisfies a criterion, and both have copies
- **THEN** the claim for that criterion lists the absolute path of both copies

#### Scenario: Canvas name resolved
- **WHEN** a `Design` line names `habits-pages#artboard-streaks-list-default-desktop`, that artboard has no copy, and the local `designs.json` maps `habits-pages` to a link
- **THEN** the claim carries `<that link>#artboard-streaks-list-default-desktop`

#### Scenario: Canvas name unresolved
- **WHEN** an artboard of a claim has no copy and no local `designs.json` defines its canvas name
- **THEN** the agent reports the design comparison of that claim as `could not test`, with the reason that the canvas is not recorded on this machine

### Requirement: A user-interface claim is judged against its artboards
The `code-validator` agent SHALL have the `Artifact` tool. For a user-interface claim with artboards, it SHALL read each artboard's copy with `Read` when the claim gives one, and SHALL open its link only when the claim gives no copy. It SHALL compare the page it drives with the artboard's layout, copy and states. A difference that the claim's criterion covers SHALL make the claim `not met`, with the artboard's copy path or link and what differs as evidence.

#### Scenario: Error message differs
- **WHEN** the artboard shows "That name is taken" and the page shows "Error"
- **THEN** the claim is `not met`, with the artboard's copy path or link and both texts as evidence

#### Scenario: Copy read, canvas not opened
- **WHEN** a claim gives a copy for each of its artboards
- **THEN** the agent reads the copies and opens no link, also in a session with no `Artifact` tool

#### Scenario: Mobile artboard
- **WHEN** a claim names a mobile artboard
- **THEN** the agent drives the page at the mobile artboard's width and compares it with that artboard

#### Scenario: Artboard cannot be opened
- **WHEN** a copy cannot be read, or an artboard link with no copy fails to open
- **THEN** the claim is `could not test`, with the copy path or link and the error as evidence

### Requirement: Validate copies no artboard
Validate SHALL NOT copy an artboard, its markup or a screenshot of it into the checkout's tracked files or the slice folder. It SHALL NOT change the slice's `designs/` folder. A file that a read saves SHALL go under `.scratch/`.

#### Scenario: Validation with artboards
- **WHEN** a slice run with artboards ends
- **THEN** the only file validate added or changed in the slice folder is the result file, and the `designs/` folder is as plan left it

### Requirement: An interaction artboard is judged as behaviour
For an artboard whose stem ends in `-interaction`, the `code-validator` agent SHALL test the trigger, rules and edge cases that the artboard states against the running code. It SHALL NOT size the page to the artboard or compare its layout.

#### Scenario: Edge case not handled
- **WHEN** an interaction artboard says that an edit made during a name check drops the old result, and the page shows the old result
- **THEN** the claim is `not met`, with the artboard link and the observed behaviour as evidence
