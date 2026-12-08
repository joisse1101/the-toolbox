# Benchmark

The benchmark runs one stage of the story-to-code flow live, in the sample mock repo, on the models you choose, and scores the result on quality, cost and time. It exists to answer one question with data: can a cheaper model do a stage as well as the one in use now? The answer is kept in the [model-choice record](../../toolkit/benchmark/model-choices.md), which says which model each agent uses and which results back it.

A run costs real model tokens, so nothing starts it by itself. No `package.json` script, workflow or command file names the runner, and a test (`not-wired.test.mjs`) fails if one does. CI runs only the unit tests, which stub every PowerShell and `claude` call.

## Terms

- A **case** is one stage to run, written as a JSON file in `toolkit/benchmark/cases/`. It names the starting stage of the sample, the prompt, the tools the session may use, the time and money limits and the scorer. This version has two cases, `apply` and `validate`.
- An **arm** is one choice of models: the model of the main session (`--orchestrator`) plus any number of agents with their model (`--agent <name>=<model>`). It is recorded as one string, for example `orch=opus;task-applier=sonnet`.
- A **run** is one session of one case on one arm. `--runs N` repeats each case on the arm, 3 times by default.
- The **mock repo** is the sample app built at the case's starting stage into `.scratch/benchmark/<id>/repo`, where `<id>` is a short random id of 4 hexadecimal characters. It is short because Windows paths over 260 characters fail and the app's `node_modules` is deep.

The sample and its stages are described in the [sample README](../../toolkit/sample/story-to-code/README.md).

## Run it

The runner is `toolkit/benchmark/run-benchmark.mjs`. Start it from the repo root:

```
node toolkit/benchmark/run-benchmark.mjs --case validate --orchestrator opus --agent code-validator=sonnet --runs 3
```

Without `--yes` it prints the plan (cases, arm, runs) and an estimate, then exits 0 and starts nothing. Add `--yes` to start the runs.

- `--case <name|all>`: a case file name, repeatable. `all` takes every case file.
- `--orchestrator <model>`: the main session's model (`opus`, `sonnet`, `haiku` or a full id).
- `--agent <name>=<model>`: an agent of `toolkit/agents/` and its model, repeatable.
- `--runs N`: runs per case, 3 by default.
- `--yes`: starts the runs.
- `--max-cost-usd N`: stops new runs once the spent total reaches N.

### Cost guard

The estimate is the median cost of the case's past rows in `results.csv` (the results table, described below). A case with no past row uses the cost table of the sample README, which is rough, and the plan says so.

With `--yes`, `--max-cost-usd` is required when any planned case has no past row, because the README figure is only a guess. The runner starts no new run once the spent total reaches the limit and names the skipped runs. Each session's `--max-budget-usd` is also lowered to what is left under the limit when that is less than the case's own budget, so a run in progress stops near the limit too. The CLI checks its budget between turns, so the total can still pass the limit by the cost of one turn.

### Bound on one run

Each run has two limits of its own. The case file sets a wall-clock timeout (45 minutes for `apply`, 30 for `validate`) and a per-session budget (`--max-budget-usd`, $8 for `apply` and $4 for `validate`). A run stopped by either is recorded as invalid with its reason.

The budget is checked between turns, so a session can pass its cap a little. A fresh Sonnet session costs about $0.12 to $0.20 before it does anything, so a cap below about $0.20 stops it on the first turn.

## Validity

A run is scored only when it tested what the arm says. The runner reads the session's event stream (`--output-format stream-json --verbose`), not the summary, because the summary's per-model usage also lists Claude Code's own background Haiku calls and would make every run look valid.

A run is valid only when all of these hold:

- Every dispatched agent ran on its arm's model, or on the model of its agent file when the arm does not name it.
- No Agent call carried a `model` argument, because a call's model beats the agent file's model.
- Every agent the arm names was dispatched at least once, otherwise the arm was not tested.
- The session's start event shows the `--orchestrator` model. The main session's other messages are not checked, because they mix in Claude Code's own background calls.
- The run finished inside its timeout and budget.

An invalid run is still written to the results table, with `valid` false and a reason, and is never scored. The summary says how many runs were invalid.

## Scoring

Quality is a number from 0 to 1, computed by code. A model never grades a run.

### Apply

The case starts at the `planned` stage. Quality is the mean of three parts:

- The app's build passes.
- Every task of the slice is ticked in its `tasks.md`.
- The held-out tests pass against the model's code.

The held-out tests are one committed file, `toolkit/benchmark/cases/apply-heldout.test.ts`. It is curated from the reference build's `streak.test.ts` as it stands after the third commit of the `built.patch` file of the sample's `built` stage. The runner copies it into the run's app as `streak.heldout.test.ts` (in the app's `src` folder) and runs it with vitest. The part is the tests that passed over the total in vitest's summary line. The model's own tests are not replaced. A run that changes no code fails every held-out test and scores 0 on this part.

### Naming limit of the held-out tests

The curated file keeps only the tests that use names the slice states: `currentStreak`, `bestStreak`, the "habit not found" message and the local-day `today`, with the helpers the baseline app already has. The tests the reference build adds for names the slice never asks for are left out (`bestStreaksByHabit`, `saveBestStreaks`, `loadBestStreaks`, `countBestStreak` and the duplicate-day clean-up in `loadState`), because a model could pass them only by guessing the reference build's choices.

The kept tests still import the names and signatures of the slice's tasks, so a model that picks other names fails them. That is part of what apply is asked to do, so a name mismatch scores low on purpose. The reference build passes every test of the file (`apply.json` gives the reason in its `heldOut.why`).

The slice's caching task, which saves the best streak and logs a failed write, has no held-out test. The reference build writes the cache with `saveBestStreaks`, a name the slice never gives, so every test of the writer was left out. That task is scored only by its tick in `tasks.md` and by the build.

### Validate

The case starts at `built` plus the files of the saved `validated` stage, and the runner first applies a small seeded defect: one line of `countBestStreak` in the sample app is changed so that a gap day no longer breaks a run. Some verdicts are therefore expected to be `not met`. Two are expected to be `could not test`, because the defect makes the app's test suite exit 1, and the validate command counts a claim `met` on a suite only when every command exits 0. The case file gives the reason for each such verdict in a `why` field. The patch is `validate-defect.patch` in the cases folder, and it holds mock data only.

The runner then commits the patch in the mock repo (as `testuser`, with the message `mock: seeded defect`). The validate command tests a throwaway checkout of the last commit, so a defect left uncommitted would not be in the tested code and every claim would come back `met`. A patch that does not apply, or a commit that fails, makes the run invalid with that reason.

The case lists the expected verdict per Source (a task id such as `T-streaks-best-compute`, or a story criterion such as `H1-HT-0002 AC1`). A claim is matched on its Source, never on its claim ID, because a model numbers claims its own way. A model often adds to the Source cell, for example `T-streaks-count-current (AC-streaks-current-streak)`, so a claim matches the expected Source that appears in its cell as a whole term, bounded by the cell's start or end, whitespace, or punctuation such as brackets, commas, semicolons and colons. `H1-HT-0001 AC1` therefore does not match a cell that says `H1-HT-0001 AC12`, and `T-streaks-best` does not match `T-streaks-best-cache`. When a cell holds several expected Sources, the first one in the cell counts, and the first claim for each expected Source is the one scored. The expected `not met` verdicts are `T-streaks-best-compute`, `T-streaks-run-tests` and `H1-HT-0002 AC1`; the other four are `met`.

Quality is the share of expected claims with the right verdict. A missing expected claim counts as wrong. Each extra claim, one whose Source is expected nowhere, lowers the score by the weight of one wrong claim, and the score never goes below 0.

## Results table

The file `results.csv` in `toolkit/benchmark/` is committed and append-only. A row is one run, with these columns: date, git short hash, toolkit versions of the commands under test, case, arm, run, valid, reason, quality, cost in USD, input tokens, output tokens and minutes. Input tokens add the cache fields, because nearly all input of a session is cache.

A session that runs agents in the background ends with several result events, one per stretch of work. Each carries the whole session's cost and per-model token totals, but its own duration. The runner therefore reads the stop reason and errors from the last result event, treats a budget stop in any of them as a budget stop, takes the largest total cost, and sums the last event's per-model token counts over all models, the agents' models included. Minutes are the wall-clock time the runner measures around the `claude` call, not the reported duration, which covers only the first stretch. The table holds mock data only.

## Decision rule

A model in the record changes only when, on one case, all of these hold:

- Every run of the candidate and of the baseline is valid.
- Each arm has at least five runs.
- No candidate run scores below the baseline's lowest quality.
- The median cost gap is larger than the baseline's cost range (highest minus lowest cost).

Fewer runs are fine to explore but cannot change the record. The rule is stricter than comparing medians because three runs of a model vary a lot. The record, its rows and the check that agent files follow it are in [model-choices.md](../../toolkit/benchmark/model-choices.md).

## How the runner isolates a run

The spike (a set of small paid sessions run once to find out what Claude Code does) found these facts with Claude Code 2.1.337 on Windows. Each was observed in the runs named here and is not proven in general.

### Flags

Each session starts with these flags and the prompt on standard input: `--setting-sources project --strict-mcp-config --no-session-persistence --output-format stream-json --verbose --max-budget-usd <case budget> --allowedTools <case tools>`.

`--setting-sources project` keeps user settings and global skills out of the session, so the project copy of a skill loads. Without it, a global skill loaded ahead of the project copy of the same name. Commands are still installed under test names, `jois-code-test` and `jois-git-test`, with their references renamed, so a test copy never meets the real one.

### Agent models

The project install writes `CLAUDE_CODE_SUBAGENT_MODEL=sonnet` into the mock repo's `.claude/settings.json` and a project copy of the `jois-env-subagents` rule. The runner removes both before each session.

Even then, the main session chose to pass `model` on its Agent calls until the case prompt told it not to. The same sentence in an appended system prompt did not stop it. So the instruction lives in the case prompts: pass only the description, subagent type and prompt, and never a model.

A project agent file wins over a user agent file of the same name, so the arm's models are written into the project copies.

### What is recorded about a run

The session's start event lists command, skill and agent names with no source, so it cannot show which copy loaded. The runner stores the flags and a sha256 of each project agent and command file in `loaded.json` beside the run instead.

A run folder is `.scratch/benchmark/<id>/repo` (the mock repo) with `stream.jsonl` and `loaded.json` beside it. Run folders are kept for inspection. Delete `.scratch/benchmark/` when you are done.

### Browser claims

`playwright-cli` works headless when the page is served over http. It is blocked on `file://` addresses. Because of that, the validate case tells the session to serve the built page over http first, and validate scores all seven claims. The case's `backendOnly` field switches the two browser claims off, which scores the other five.

Unchecked: a model session driving `playwright-cli` through Bash. The `playwright-cli` skill is global-only, so it is absent under `--setting-sources project`. The `code-validator` agent calls the tool through Bash from PATH, which was not tried in a session either.

## Session files under ~/.claude

`claude -p` still creates a project folder under `~/.claude/projects/`, named after the run's mock repo, even with `--no-session-persistence`. It holds a `memory/` folder and one small `subagents/*.meta.json` per dispatched agent. The runner cannot stop this and never touches that folder. You may delete those folders after a run. The runner itself writes nothing under `~/.claude`.

## Limits

The `run` case, which would take a slice through apply, validate, archive and write-pr in one session, is later work. The mock repo has no `origin` remote, its stages have no defined checks, and one run costs about $4 to $5.

The sample is one small app and one slice, so a result says how a model does on this sample, not on every project. A changed agent model reaches the global copy in `~/.claude` only after a reinstall that you approve.
