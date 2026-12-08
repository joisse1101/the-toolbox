# Proposal

## Why

The toolkit's tests check the text and scripts of the skills and commands, but nothing runs a skill against a model and scores what it produces. The model of each agent is set by judgment, not by measurement: `task-applier` and `code-validator` run on Sonnet, `test-runner` on Haiku and the main session on Opus. Once the flow runs on its own, a weak model choice shows up only as a bad PR, so the choice needs evidence.

## What Changes

### The benchmark

A benchmark runs one stage of the story-to-code flow live in the sample mock repo (`toolkit/sample/story-to-code/`), starting from that stage's saved input. The first cases are `apply` and `validate`. A `run` case (the whole chain to the write-pr stop) is later work: the mock repo has no `origin` remote, its stages have no defined checks and one run costs about $4 to $5. Each run is scored on three measures:

- quality, from checks that a script makes and never from the model's own claim: for apply, the build, ticked tasks and held-out tests from the sample's reference build; for validate, the verdicts matched against recorded verdicts, with a seeded defect so some are `not met`;
- cost, as dollars and tokens used;
- time, as wall-clock minutes.

Each run names the model of the orchestrator and of each agent, so that the same stage can be compared across models. A run counts only when every agent it dispatched ran on its arm's model, which the runner reads from the session's event stream. Results are saved as a table in the repo with the date and the toolkit version, so a later run shows whether a skill edit made things better or worse. A model changes in the record only after at least five valid runs show a clear gain.

A benchmark run costs real model tokens, so it starts only when the user asks for it. It never runs from `npm test`, CI or another command.

### The model-choice record

One record holds the chosen model for each agent and for the main session's own steps, with the benchmark result that backs each choice. The agent files and the `jois-env-subagents` rule follow that record.

The starting baseline is the current setup: Opus as orchestrator, Sonnet for `task-applier`, `code-validator` and `jois-worker`, and Haiku for `test-runner`. The first candidates to measure are these:

- validate's claim extraction on Sonnet, which the main session now does on Opus;
- `code-validator` on Haiku, as a whole agent;
- `task-applier` on Haiku, for apply.

## Capabilities

### New Capabilities
- `skill-benchmark`: running a stage live on the sample, scoring quality, cost and time, and saving the results table.
- `agent-model-choice`: the record of the chosen model for each agent and orchestrator step, with the benchmark result behind it.

### Modified Capabilities
- `toolkit-subagent-model`: the models the agents pin come from the model-choice record instead of being fixed in the requirement.

## Impact

The change adds a benchmark runner under `toolkit/` and a results file. The design compares a toolkit script with `claude plugin eval` and picks one. The change also touches these files:

- `toolkit/agents/*.md`, when a recorded choice changes a model
- `toolkit/rules/jois-env-subagents.md`
- the sample's `README.md`
- `toolkit/sample/story-to-code/build-mock-repo.ps1`, which gains an optional `-Path` parameter

Each starting stage is built under `.scratch/` with `toolkit/sample/story-to-code/build-mock-repo.ps1`. The docs gain a benchmark page in `wiki/toolkit/` and a line in the Toolkit Guide. The change is best run after `autonomous-slice-run` (merged), `land-pr-stack` and `scope-aware-review` (open PRs) are merged, so that it measures the new commands too.
