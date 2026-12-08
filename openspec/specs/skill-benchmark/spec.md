# skill-benchmark Specification

## Purpose

Runs one stage of the story-to-code flow live in the sample mock repo, scores the run on quality, cost and time, and saves the result in a table, so a model or skill change can be compared with evidence.

## Requirements

### Requirement: A case describes one stage to run
Each case SHALL be one JSON file under `toolkit/benchmark/cases/`. It SHALL name the starting stage of the sample, the prompt (holding the answers a headless session needs), the allowed tools and the scorer. The first cases SHALL be `apply` and `validate`. A `run` case is later work.

#### Scenario: The two first cases
- **WHEN** the cases folder is read
- **THEN** it SHALL hold `apply` (starting at stage `planned`) and `validate` (starting at the stage after apply, with a seeded defect), and no `run` case

#### Scenario: Incomplete case
- **WHEN** a case file lacks its stage, prompt, tools or scorer
- **THEN** the runner SHALL refuse to start and SHALL name the file and the missing field

### Requirement: An arm names the models to compare
The runner SHALL take `--orchestrator <model>` and a repeatable `--agent <name>=<model>`. These make one arm. Each run SHALL write the arm's agent models into project copies of the agent files, never into the toolkit's own files or `~/.claude`.

#### Scenario: Agent model set
- **WHEN** the runner starts with `--agent code-validator=haiku`
- **THEN** the project copy of `code-validator.md` in the run's mock repo SHALL declare `model: haiku` and the toolkit's own agent file SHALL be unchanged

#### Scenario: Unknown agent
- **WHEN** `--agent` names an agent that is not in `toolkit/agents/`
- **THEN** the runner SHALL stop before any run and SHALL name the agent

### Requirement: Each run is isolated
Each run SHALL build the case's starting stage into its own short-named folder under `.scratch/benchmark/`, install the commands under test under test names, and run `claude -p` there with the prompt on standard input and with `--strict-mcp-config`. The runner itself SHALL write nothing under `~/.claude`. The run SHALL limit what the session loads from the user's setup as far as Claude Code allows, and the runner SHALL record what loaded.

#### Scenario: Test names
- **WHEN** a run installs the commands under test
- **THEN** they SHALL carry the names `jois-code-test` and `jois-git-test` with their references renamed, so a global copy does not load ahead of them

#### Scenario: Run folder
- **WHEN** a run finishes
- **THEN** its mock repo and the session's event stream SHALL be under `.scratch/benchmark/<run id>/` and the runner SHALL have written nothing outside the project

#### Scenario: Loaded items recorded
- **WHEN** a run starts its session
- **THEN** the commands, skills and agents named in the session's init event, with their source when given, SHALL be stored with the run

### Requirement: A run is valid only on the arm's models
The runner SHALL run the session with `--output-format stream-json --verbose`. For each Agent tool call it SHALL record the agent type, whether the call passed a `model` argument and the model of the messages that carry that call's `parent_tool_use_id`. A run SHALL be valid only when every dispatched agent ran on its arm's model and no Agent call passed a `model` argument. An invalid run SHALL NOT be scored.

#### Scenario: Agent ran on another model
- **WHEN** the arm sets `task-applier` to haiku and its messages show another model
- **THEN** the row SHALL read `valid` false with empty quality, and the reason SHALL be printed

#### Scenario: Call passed a model
- **WHEN** an Agent call carries a `model` argument
- **THEN** the run SHALL be invalid even if the agent ran on the arm's model

#### Scenario: Background calls ignored
- **WHEN** the stream holds model calls that belong to no Agent call, such as Claude Code's own small background calls
- **THEN** they SHALL NOT make a run valid or invalid

#### Scenario: No agent dispatched
- **WHEN** the arm names an agent and the run dispatched none of that type
- **THEN** the run SHALL be invalid, with the reason that the agent never ran

### Requirement: A run is scored on quality, cost and time
Each valid run SHALL get a quality score from 0 to 1 from the case's scorer, a cost in US dollars with input and output tokens, and a time in minutes. The score SHALL come from checks that a script makes on the mock repo and the session's output, never from the model's own claim.

#### Scenario: Apply scored
- **WHEN** an `apply` run ends
- **THEN** quality SHALL be the mean of three parts: the build passes, every task of the slice is ticked, and the held-out tests curated from the sample's `stages/built/` reference build pass against the model's code

#### Scenario: No-op apply
- **WHEN** a run changes no code
- **THEN** its held-out part SHALL score 0

#### Scenario: Validate matched by source
- **WHEN** a `validate` run ends
- **THEN** each claim SHALL be matched to an expected claim by its Source (task id or criterion), not by claim ID, and quality SHALL be the share of expected claims whose verdict equals the recorded verdict

#### Scenario: Missing and extra claims
- **WHEN** a run omits an expected claim or reports a claim with no expected source
- **THEN** the omitted claim SHALL count as wrong and each extra claim SHALL lower the score

#### Scenario: Seeded defect
- **WHEN** the `validate` case starts
- **THEN** the runner SHALL first apply the case's mock defect patch to the validated stage, so that the recorded verdicts include `not met`

#### Scenario: Browser claims
- **WHEN** the spike shows that the browser tool cannot run headless
- **THEN** the case SHALL score backend claims only and the docs SHALL say so

### Requirement: A run has a cost bound
Each run SHALL have a wall-clock timeout, and the session SHALL get the CLI's per-session budget limit when Claude Code has one. A run stopped by either SHALL be recorded invalid with its reason. The runner SHALL read cost, tokens and time from the session's result event.

#### Scenario: Timeout
- **WHEN** a run passes its timeout
- **THEN** the runner SHALL stop it and record an invalid row that names the timeout

#### Scenario: Budget stop
- **WHEN** the session stops at its budget limit
- **THEN** the row SHALL be invalid and SHALL name the budget

### Requirement: Runs repeat and results are summarised
The runner SHALL run each case and arm `--runs N` times, with 3 as the default. It SHALL report the median and the range of quality, cost and time for each case and arm, from valid runs only, and SHALL state how many runs were invalid.

#### Scenario: Default repeats
- **WHEN** `--runs` is not given
- **THEN** the plan SHALL show three runs per case and arm

#### Scenario: Summary states one was invalid
- **WHEN** one of three runs is invalid
- **THEN** the summary SHALL use the two valid runs and SHALL state that one was invalid

### Requirement: A benchmark never starts without consent
Before any run the runner SHALL print the plan (cases, arms and runs) and a cost estimate, and SHALL run only when `--yes` is given. `--max-cost-usd` SHALL be required when any planned case has no past figure. With it, the runner SHALL start no new run once the spent total reaches the limit. No `package.json` script, workflow or command file SHALL start the runner.

#### Scenario: No consent flag
- **WHEN** the runner starts without `--yes`
- **THEN** it SHALL print the plan and the estimate, start no model run and exit

#### Scenario: Cost limit reached
- **WHEN** the spent total reaches `--max-cost-usd` between two runs
- **THEN** the runner SHALL start no further run, SHALL save the rows so far and SHALL name each skipped run

#### Scenario: Limit required without a figure
- **WHEN** a planned case has no row in the results file and no seeded figure, and `--max-cost-usd` is missing
- **THEN** the runner SHALL refuse to start and SHALL say the limit is required

#### Scenario: Estimate seeded
- **WHEN** the results file has no row for a case
- **THEN** the estimate SHALL use the figure from the sample README's cost table and say so

#### Scenario: Not wired to automation
- **WHEN** the tests scan the `package.json` scripts, the workflows and the command files
- **THEN** none SHALL reference the runner

### Requirement: Results are saved in an append-only table
Each run SHALL add one row to `toolkit/benchmark/results.csv`. A row SHALL hold the date, the git short hash, the toolkit versions of the commands under test, the case, the arm, the run number, whether it was valid, the reason when not, quality, cost in dollars, input and output tokens and minutes. The runner SHALL never edit or delete an earlier row. Rows SHALL come from the sample's mock data only.

#### Scenario: Row added
- **WHEN** a run finishes
- **THEN** one row SHALL be appended and the earlier rows SHALL be byte-for-byte unchanged

#### Scenario: Invalid row
- **WHEN** a run is invalid
- **THEN** its row SHALL still be appended with `valid` false, its reason and empty quality

### Requirement: Calls to other programs can be stubbed
The runner SHALL start PowerShell with `-NoProfile -ExecutionPolicy Bypass -File` and `claude` with the prompt on standard input. Every such call SHALL go through one function that a test can replace, so the unit tests make no PowerShell and no model call.

#### Scenario: Tests stub the calls
- **WHEN** the unit tests run
- **THEN** no PowerShell process and no `claude` process SHALL start
