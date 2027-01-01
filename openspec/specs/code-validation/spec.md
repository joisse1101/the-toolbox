# code-validation Specification

## Purpose

Tests whether code does what its plan or its PR says, and reports each requirement as met, not met or could not test, with evidence, so that a reviewer and the archive step can rely on the result.

## Requirements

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
Validate SHALL NOT edit the code under test, SHALL NOT commit or push, and SHALL NOT write to GitHub or GitLab. Its only write outside the throwaway checkout SHALL be the result file of a slice run or a change run.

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

### Requirement: A claim carries its task's artboards
A claim built from a task with a `Design` line SHALL carry that line's artboards. For an artboard with a copy, it SHALL carry the copy's path in the throwaway checkout when the tested commit tracks it, and otherwise its absolute path in the main checkout. For an artboard with no copy, it SHALL carry the canvas link that `read-diagrams.mjs` resolves, or pass the name as unresolved, never guessed.

#### Scenario: Claim from a screen task
- **WHEN** a task with a `Design` line naming two artboards satisfies a criterion, and the tested commit tracks both copies
- **THEN** the claim for that criterion lists the path of both copies inside the throwaway checkout

#### Scenario: Claim from a screen task with local copies only
- **WHEN** both copies exist only in the main checkout's slice folder
- **THEN** the claim lists the absolute path of both copies in the main checkout

#### Scenario: Canvas name resolved
- **WHEN** a `Design` line names `habits-pages#artboard-streaks-list-default-desktop`, that artboard has no copy, and the local `designs.json` maps `habits-pages` to a link
- **THEN** the claim carries `<that link>#artboard-streaks-list-default-desktop`

#### Scenario: Canvas name unresolved
- **WHEN** an artboard of a claim has no copy and no local `designs.json` defines its canvas name
- **THEN** the agent reports the design comparison of that claim as `could not test`, with the reason that the canvas is not recorded on this machine

### Requirement: A user-interface claim is judged against its artboards
The `code-validator` agent SHALL have the `Artifact` tool, which in a session with the `mcp__claude-artifacts__*` tools instead is `mcp__claude-artifacts__read_file`. For a user-interface claim with artboards, it SHALL read each artboard's copy with `Read` when the claim gives one, and SHALL open its link only when the claim gives no copy. It SHALL compare the page it drives with the artboard's layout, copy and states. A difference that the claim's criterion covers SHALL make the claim `not met`, with the artboard's copy path or link and what differs as evidence.

#### Scenario: Error message differs
- **WHEN** the artboard shows "That name is taken" and the page shows "Error"
- **THEN** the claim is `not met`, with the artboard's copy path or link and both texts as evidence

#### Scenario: Copy read, canvas not opened
- **WHEN** a claim gives a copy for each of its artboards
- **THEN** the agent reads the copies and opens no link, also in a session with neither the `Artifact` tool nor `mcp__claude-artifacts__read_file`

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

### Requirement: Browser tool checked before a user-interface claim
Before it tests the first user-interface claim, the `code-validator` agent SHALL check for a browser tool with `playwright-cli --version`, then `npx --no -- playwright-cli --version` (which never downloads). The report SHALL say which check failed. When both fail, every user-interface claim of its group SHALL be `could not test` with the reason `no browser tool`, the exact failure text of both and a project-local install hint (`npm install --save-dev @playwright/cli`). It SHALL NOT install anything globally. Backend and end-to-end claims SHALL still be tested. An end-to-end claim whose flow needs a page SHALL get the same check, and with no browser tool it SHALL be tested with a given test command that covers it, or else be `could not test` with the same reason.

#### Scenario: No browser tool
- **WHEN** both commands fail and the group holds a user-interface claim
- **THEN** that claim SHALL be `could not test` with the reason `no browser tool` and the failure text

#### Scenario: End-to-end claim that needs a page
- **WHEN** both commands fail and no given test command covers an end-to-end claim whose flow needs a page
- **THEN** that claim SHALL be `could not test` with the reason `no browser tool`

#### Scenario: Backend claims unaffected
- **WHEN** both commands fail and the group holds a backend claim
- **THEN** the agent SHALL test the backend claim with the project's own test command as usual

### Requirement: The PR form reads the host first
In the PR form, validate SHALL read the host of the `origin` remote before any call to a hosting CLI, and SHALL pick GitHub or GitLab by the rules of `jois-git:write-pr`. On any other host, with no `origin`, or when the GitLab CLI is missing, it SHALL say so, test nothing and install nothing. The slice form and the change form SHALL NOT need a host.

#### Scenario: GitHub project
- **WHEN** `origin` is on `github.com` and the user runs `/jois-code:validate 123`
- **THEN** validate reads PR 123 with `gh` and never calls `glab`

#### Scenario: GitLab project
- **WHEN** `origin` is `https://gitlab.example.com/group/repo.git` and the user runs `/jois-code:validate 123`
- **THEN** validate reads merge request 123 with `glab` and never calls `gh`

#### Scenario: Self-hosted GitLab without gitlab in its name
- **WHEN** `origin` is on `code.example.com` and `glab auth status --hostname code.example.com` succeeds
- **THEN** validate treats the host as GitLab

#### Scenario: Unknown host
- **WHEN** the host is neither GitHub nor a GitLab server that `glab` is logged in to
- **THEN** validate names the remote and tests nothing

#### Scenario: Slice in a project with no remote
- **WHEN** the user runs the slice form or the change form in a repository with no `origin`
- **THEN** validate runs as before and reads no host

### Requirement: Claims of a GitLab merge request
For a GitLab merge request, validate SHALL build its claims from the description and from the issues that the merge request closes. When it closes no issue, or an issue cannot be read, validate SHALL say so and go on with what it could read.

#### Scenario: Merge request that closes an issue
- **WHEN** merge request 12 closes issue 7
- **THEN** the claims come from the description of merge request 12 and from issue 7, and each names its source

#### Scenario: No closing issue
- **WHEN** the merge request closes no issue
- **THEN** validate says so and builds the claims from the description alone

#### Scenario: Issue in an external tracker
- **WHEN** the merge request closes an issue that `glab` cannot read, such as one in another tracker
- **THEN** validate names the issue, says it was not read, and goes on

### Requirement: A merge request is tested at its head
Validate SHALL fetch the code of a merge request from the head ref that GitLab keeps for it on `origin`, so that a merge request from a fork can be tested too. When the ref cannot be fetched, it SHALL say so and test nothing.

#### Scenario: Merge request from a fork
- **WHEN** the source branch of the merge request is in a fork
- **THEN** validate fetches its head from `origin` and tests that commit in the throwaway checkout

#### Scenario: Head ref is gone
- **WHEN** the merge request was closed or merged long ago and GitLab has deleted its head ref
- **THEN** validate says the code can no longer be fetched and tests nothing

### Requirement: Someone else's merge request needs confirmation
The confirmation before someone else's PR SHALL apply to a GitLab merge request in the same way, with the merge request's author compared with the current user. Until the yes, validate SHALL run only the read-only lookups of the merge request and its issues.

#### Scenario: Foreign merge request
- **WHEN** the author of the merge request is another person, or validate is not sure
- **THEN** validate asks, and fetches, installs and runs nothing until the user says yes

### Requirement: GitLab reports use GitLab's words
On a GitLab host the PR form SHALL call the item a "merge request" and number it `!<n>` in its messages and its report. On GitHub it SHALL keep "PR" and `#<n>`.

#### Scenario: Report on GitLab
- **WHEN** validate has tested merge request 12 on a GitLab host
- **THEN** the report says "merge request" and `!12`

### Requirement: The testing agent calls no hosting CLI
The `code-validator` agent SHALL NOT run `gh` or `glab`, and a hook SHALL block both, also when `glab` is called by its full path or with the `.exe` suffix.

#### Scenario: glab call
- **WHEN** the agent tries `glab mr view 12`
- **THEN** the hook blocks the call

#### Scenario: Full path to glab
- **WHEN** the agent tries `"C:\Program Files\glab\glab.exe" mr view 12`
- **THEN** the hook blocks the call

#### Scenario: Ordinary command
- **WHEN** the agent runs `npm test`
- **THEN** the hook lets it through

### Requirement: Validator opens pages only in the headless shell
The `code-validator` agent SHALL open every page in `chromium-headless-shell`, through the `playwright-cli` settings file the toolkit ships, with whichever form of the tool its browser check chose. It SHALL look for the file in the user's installed commands first and in the project's installed commands second. It SHALL NOT start or attach to an installed Chrome or Edge.

#### Scenario: Tool on the path
- **WHEN** `playwright-cli --version` succeeds and the agent opens a page
- **THEN** the page SHALL open in `chromium-headless-shell`

#### Scenario: Project-local fallback form
- **WHEN** only `npx --no -- playwright-cli` works and the agent opens a page
- **THEN** the page SHALL open in `chromium-headless-shell` with the same settings file

#### Scenario: Toolkit installed in the project only
- **WHEN** the settings file is not among the user's installed commands and is among the project's
- **THEN** the agent SHALL use the project's file

### Requirement: Validator's hook refuses another browser
The agent's Bash hook SHALL refuse a `playwright-cli` call that opens a page without the shipped settings file directly after `open`, that attaches to a running browser, or that names another browser, in both forms of the tool. The refusal SHALL state the form to use.

#### Scenario: Open without the settings file
- **WHEN** the agent runs `playwright-cli open http://127.0.0.1:8000/` or the same through `npx --no --`
- **THEN** the hook SHALL refuse the call and no browser SHALL start

#### Scenario: Another browser named beside the settings file
- **WHEN** the agent passes the settings file and also `--browser=msedge`
- **THEN** the hook SHALL refuse the call

#### Scenario: Other calls of the tool
- **WHEN** the agent runs `playwright-cli --version`, `click`, `eval`, `resize` or `close`
- **THEN** the hook SHALL allow the call

### Requirement: Missing headless shell gives could not test
When the headless shell or the settings file is missing, the agent SHALL stop its browser checks and make each claim that needs a page `could not test`, with the failure text and an install hint. It SHALL install nothing and start no other browser. Backend claims SHALL still be tested, and an end-to-end claim that needs a page SHALL follow the rule for a missing browser tool.

#### Scenario: Headless shell not installed
- **WHEN** opening a page fails because `chromium-headless-shell` is not installed
- **THEN** the claim SHALL be `could not test` with the reason `headless shell not installed`, and the hint SHALL be `install-browser chromium-headless-shell`, run through the form of the tool that the agent used

#### Scenario: Settings file not installed
- **WHEN** the settings file is in neither installed location
- **THEN** the claim SHALL be `could not test` with the reason `browser settings file not found`, and the hint SHALL name the installer command that installs it
