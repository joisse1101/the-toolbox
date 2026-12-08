# Design

## Context

See proposal.md for why. Today the tests check the text and scripts of skills, never what a model produces. The sample mock repo (`toolkit/sample/story-to-code/`) holds a saved result for each stage. `build-mock-repo.ps1 -Stage <name>` builds that stage into `.scratch/mock-app/` only, refuses to build when the folder exists unless `-Reset` is given, and calls no model.

`toolkit/tests/story/sample-stages.test.mjs` already runs the sample's checkers with no model. The scorers reuse them. The sample's `stages/built/built.patch` holds the reference build of the streaks slice: app code (`streak.ts`, `storage.ts`, `main.ts`), its tests (`streak.test.ts`) and wiki pages. The saved `validated` stage has a `validation.md` whose rows are claim, Source (a task id such as `T-streaks-best-cache`, or a story criterion such as `H1-HT-0001 AC1`), verdict and evidence. Two of its claims test a page in a browser.

The agents pin their model in frontmatter. The global rule `jois-env-subagents` tells a session to pass `model: sonnet` on every Agent call, and a call's model wins over the agent file's model. A global copy of a command or skill in `~/.claude` loads ahead of a project copy. `claude -p` itself saves session files under `~/.claude`.

## Goals / Non-Goals

**Goals:**
- Compare models for the same stage on quality, cost and time, with the result saved in the repo.
- Make an invalid comparison visible: a run that did not use the arm's models is never scored.
- Never spend tokens without the user's go-ahead.

**Non-Goals:**
- No run from `npm test`, CI or any command.
- No write by the runner to `~/.claude`, and no global reinstall.
- No model-written grading.
- No `run` case in this version. It is later work: the mock repo has no `origin` remote, its stages have no defined checks and one run costs about $4 to $5.
- No change to the sample's saved stages.

## Decisions

### 1. Own runner, not `claude plugin eval`

- It has no script grader. Our quality is our own checkers and recorded verdicts.
- It documents no way to set subagent models, which is the point of the benchmark.
- It needs a plugin package. The toolkit installs loose skills, commands and agents.
- It may publish reports to claude.ai, which could expose sample data and the user's work.

Re-check `plugin eval` when it gains a script grader and a subagent model setting.

### 2. A Node script in the toolkit zone

The runner is `toolkit/benchmark/run-benchmark.mjs`. It has no dependencies and imports nothing outside `toolkit/`. Every call to PowerShell or `claude` goes through one function (`exec`) that a test replaces. PowerShell is started with `-NoProfile -ExecutionPolicy Bypass -File`. `claude` gets the prompt on standard input, so a long prompt hits no command-line limit or quoting problem.

For each run, in this order:
1. Build the case's starting stage with `build-mock-repo.ps1 -Stage <stage> -Path .scratch/benchmark/<run id>`. The run id is short (for example `a3f9`), because Windows paths over 260 characters fail and the mock repo has deep `node_modules` paths.
2. For the validate case, apply the case's defect patch (see 4).
3. Install the commands under test as `jois-code-test` and `jois-git-test` with references renamed. Skills under test get test names too if the spike shows a global skill loads ahead of the project copy.
4. Write the arm's agent models into the project copies of the agent files.
5. Run `claude -p --model <orchestrator> --strict-mcp-config --output-format stream-json --verbose --allowedTools <case tools>` with the prompt on stdin, plus the isolation flags from the spike (see 7) and the budget flag and timeout (see 8).
6. Check validity, score, and append a row.

### 3. The build script gets a `-Path` parameter

`build-mock-repo.ps1` gains an optional `-Path` (default stays `.scratch/mock-app`). The deletion guard stays safe: the script resolves the path and refuses to build or delete unless it is inside the repo's `.scratch/` folder, and refuses `.scratch/` itself. This replaces moving the folder after a build, which could break the git repo and installed paths. The README and the script's help text document it.

### 4. Cases and scorers

One JSON file per case in `toolkit/benchmark/cases/` names the starting stage, the prompt, the allowed tools and the scorer. The prompt holds the answers a headless session cannot give. Cases in this version: `apply` and `validate`.

**Apply** starts at `planned`. Quality is the mean of three parts:
- the app's build passes;
- every task of the slice is ticked in `tasks.md`;
- held-out tests pass against the model's code. They are one committed file, `toolkit/benchmark/cases/apply-heldout.test.ts`, curated from the reference build's `streak.test.ts` as it stands after the third commit of `stages/built/built.patch`. The runner copies it into the run's app as `src/streak.heldout.test.ts` before scoring, so the model's own tests are not replaced, and the part is passed over total as vitest's summary line gives them.

The file keeps only the tests that use names the slice states (`currentStreak`, `bestStreak`, the "habit not found" message, the local-day `today`) and helpers the baseline app already has. The reference build's other tests check names and behaviour the slice's tasks never ask for (`bestStreaksByHabit`, `saveBestStreaks`, `loadBestStreaks`, `countBestStreak`, the duplicate-day clean-up in `loadState`), and a model could pass them only by guessing. The reference build must pass every test of the file; a run that changes no code fails them all and scores 0 on this part. A model that picks other names than the slice states still fails the kept tests, which is part of what apply is asked to do.

**Validate** starts at `built` plus the validated-stage files, with a seeded defect. The case holds a small mock defect patch (placeholder data, under `toolkit/benchmark/cases/`) that breaks one behavior, for example the streak of a habit with a gap day. The runner applies it before the session, so some expected verdicts are `not met`. The case records the expected verdict per Source. Claims are matched on Source (task id or criterion), never on claim ID, because a model numbers claims its own way. Quality is the share of expected claims with the right verdict. A missing expected claim counts as wrong. Each extra claim, one with no expected Source, lowers the score by the same weight as one wrong claim, capped at 0.

Two of the expected claims need a browser (`playwright-cli`). The spike checks whether it works in a headless session. If it does not, the case scores backend claims only, and the Benchmark page says so.

### 5. Validity from the event stream

`--output-format json` shows `modelUsage`, which also lists Claude Code's own background Haiku calls, so a family check would make every run look valid. The runner uses `--output-format stream-json --verbose` and reads the events:
- For each Agent tool call: the `subagent_type`, whether the call passed a `model` argument, and the model of the messages whose `parent_tool_use_id` is that call's id.
- A run is valid only when every dispatched agent ran on its arm's model and no Agent call carried a `model` argument. An arm that names an agent that was never dispatched is invalid (the arm was not tested).
- Calls with no `parent_tool_use_id` (the orchestrator and background calls) are checked only against `--orchestrator` for the messages of the main session.

From the init event the runner records which commands, skills and agents loaded and their source when given, and stores that with the run, so a result can be traced to the copy that ran.

The result event gives cost, tokens, duration and any stop reason. The recorded fixtures are stream-json files with placeholder data.

### 6. Arms and repeats

An arm is `--orchestrator <model>` plus any number of `--agent <name>=<model>`. `--runs N` repeats each case and arm, 3 by default. The summary gives median and range per case and arm from valid runs, and states how many runs were invalid.

### 7. Isolation, found by a spike

The spike (task 1.1) tests, in the mock repo and with a small headless session:
- `--setting-sources project` (or the nearest flag) to keep user settings out;
- removing the project copy of the `jois-env-subagents` rule, and any `CLAUDE_CODE_SUBAGENT_MODEL` in the mock repo's settings, since the rule and the variable can override an agent file;
- whether project agents win over user agents of the same name;
- whether global skills such as `jois-story-plan` load ahead of project copies;
- whether `playwright-cli` works headless;
- whether the CLI has a per-session budget flag (`--max-budget-usd` or similar);
- an appended system prompt as the other way to make agent models stick.

The runner then applies what works and records the init-event list per run. If nothing makes an arm's model stick, the benchmark cannot be trusted, and the task stops and reports. The runner itself writes nothing under `~/.claude`. `claude -p` saves its session files there, and that cannot be stopped by the runner.

### 8. Cost guard and bound

Before any run the runner prints the plan (cases x arms x runs) and an estimate, and starts only with `--yes`. The estimate comes from past rows of `results.csv`. With no past row for a case it uses the cost table of the sample's README (explore to archive stages, for example apply about $3 and validate about $1.2) and says so. `--max-cost-usd` is required whenever a planned case has no past figure in `results.csv`, because the README figures are rough. It stops new runs once the spent total reaches it. A run in progress is not killed by it, so the total can pass by one run.

Each run also gets a wall-clock timeout, and the budget flag of the CLI if the spike confirms one. A run stopped by either is recorded invalid with its reason. Skipped runs are named in the output.

No `package.json` script, workflow or command file starts the runner, and a test scans for it. CI runs only the unit tests, which stub every PowerShell and `claude` call.

### 9. Results table

`toolkit/benchmark/results.csv` is committed and append-only. Columns: date, git short hash, toolkit versions of the commands under test, case, arm, run, valid, reason, quality, cost_usd, input tokens, output tokens, minutes. The arm is one string, such as `orch=opus;task-applier=sonnet`. It holds mock data only. The per-run list of loaded items is stored beside the run under `.scratch/`, and a short form of it is not in the table.

### 10. Model-choice record

`toolkit/benchmark/model-choices.md` is a table: the agent or orchestrator step, the chosen model, and the results rows (case, arm, date) that back it. The baseline reads "baseline, not yet measured". `check_toolkit.py` checks only the agent rows against the agent files. The orchestrator-step rows are documentation. The record says that a changed agent model reaches the global copy in `~/.claude` only after a reinstall the user approves.

The `toolkit-subagent-model` requirement changes from fixed models to the model the record names. The `jois-env-subagents` rule points to the record and keeps `model: sonnet` on Agent calls.

### 11. Decision rule for changing a model

A recorded model changes only when, on one case:
- every run of the candidate and of the baseline is valid;
- each arm has at least five runs;
- no candidate run scores below the baseline's lowest quality;
- the median cost gap is larger than the baseline's cost range (highest minus lowest cost).

Fewer runs are fine to explore, but cannot change the record. This is stricter than comparing medians, because three runs of an LLM vary a lot.

### 12. Measuring the candidates costs money

The candidates are validate's claim extraction on Sonnet against Opus, `code-validator` on Haiku against Sonnet (the whole agent, with no claim filter), and `task-applier` on Haiku against Sonnet for apply. The task that measures them first prints the plan and the estimate and asks the user. Nothing runs without the go-ahead.

### 13. Where things live

- Runner, cases, defect patch, results and record: `toolkit/benchmark/`.
- Unit tests: `toolkit/tests/benchmark/*.test.mjs`, fixtures in `toolkit/tests/fixtures/benchmark/`. Pytest cases for the record check go in `toolkit/tests/test_check_toolkit.py`.
- Docs: `wiki/toolkit/Benchmark.md`, a line and table row in the Toolkit Guide, a sidebar link, and a section in the sample README.

## Risks / Trade-offs

- [The global rule or a variable overrides an arm's agent model] -> The stream check marks the run invalid. The spike finds how to make models stick, and the task stops if nothing does.
- [A global skill or command loads ahead of the project copy] -> Test names, and the init-event list stored per run.
- [Five runs per arm cost real money] -> Explore with fewer runs, which cannot change the record, then confirm with five.
- [The sample is one small app] -> A result says how a model does on this sample, not on every project. The Benchmark page says so.
- [Held-out tests depend on names from the slice's tasks] -> Documented. A name mismatch scores low on purpose.
- [The seeded defect may be found by luck or missed by the claims] -> Record the expected verdict per Source and check the recorded run once in the spike.
- [Claude Code's stream format changes] -> The scorers read recorded fixtures, so a format change fails a test, not a live run.
- [Paths over 260 characters on Windows] -> Short run ids and a short `.scratch/benchmark/` base.
- [`claude -p` writes session files to `~/.claude`] -> Stated in the docs. The runner itself writes nothing there.

## Open Questions

None that change the specs or tasks. Which arms to measure first is decided when the user sees the estimate.
