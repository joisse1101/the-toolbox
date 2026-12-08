# Model choices

This record names the model chosen for each toolkit agent and each orchestrator step, and the benchmark results behind the choice. A choice with no measured result reads "baseline, not yet measured". The agent rows are checked against the `model:` line of the agent files by `check_toolkit.py`; the orchestrator-step rows are documentation and are not checked.

## Choices

| Step | Kind | Model | Evidence (case, arm, date) |
| --- | --- | --- | --- |
| `task-applier` | agent | sonnet | baseline, not yet measured |
| `code-validator` | agent | sonnet | baseline, not yet measured |
| `jois-worker` | agent | sonnet | baseline, not yet measured |
| `test-runner` | agent | haiku | baseline, not yet measured |
| main-session orchestration of the story-to-code stages | orchestrator step | opus | baseline, not yet measured |
| claim extraction in validate | orchestrator step | opus | baseline, not yet measured |

## How a change reaches the global copy

An agent file in `toolkit/agents/` changes the global copy in `~/.claude` only after a reinstall that the user approves. Editing the record or the agent file in the repo does not change what a session loads.

## When a model changes

Change a row only when, on one case, every run of the candidate and of the baseline is valid, each arm has at least five runs, no candidate run scores below the baseline's lowest quality, and the median cost gap is larger than the baseline's cost range (highest minus lowest cost). Fewer runs may explore but cannot change the record. List the results rows in the Evidence cell and change the agent file in the same commit. The [Benchmark wiki page](../../wiki/toolkit/Benchmark.md) describes how to run the cases.
