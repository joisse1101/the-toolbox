# Model choices

This record names the model chosen for each toolkit agent and each orchestrator step, and the benchmark results behind the choice. A choice with no measured result reads "baseline, not yet measured". The agent rows are checked against the `model:` line of the agent files by `check_toolkit.py`; the orchestrator-step rows are documentation and are not checked.

## Choices

| Step | Kind | Model | Evidence (case, arm, date) |
| --- | --- | --- | --- |
| `task-applier` | agent | sonnet | apply, `orch=opus;task-applier=sonnet` against `orch=opus;task-applier=haiku`, 2026-12-08, `results.csv` rows at `013a435`: kept, see Results |
| `code-validator` | agent | haiku | validate, `orch=opus;code-validator=haiku` runs 1 to 5 against `orch=opus;code-validator=sonnet` runs 1 to 5, 2026-12-08, `results.csv` rows at `013a435`: changed, see Results |
| `ui-reviewer` | agent | sonnet | baseline, not yet measured |
| `ui-designer` | agent | sonnet | baseline, not yet measured |
| `artboard-reviewer` | agent | sonnet | baseline, not yet measured |
| `data-model-reviewer` | agent | sonnet | baseline, not yet measured |
| `slice-reader` | agent | sonnet | baseline, not yet measured |
| `slice-drafter` | agent | sonnet | baseline, not yet measured |
| `slice-verifier` | agent | sonnet | baseline, not yet measured |
| `jois-worker` | agent | sonnet | baseline, not yet measured |
| `test-runner` | agent | haiku | baseline, not yet measured |
| main-session orchestration of the story-to-code stages | orchestrator step | opus | baseline, not yet measured (validate only, see the next row) |
| claim extraction in validate | orchestrator step | opus | validate, `orch=sonnet;code-validator=sonnet` against `orch=opus;code-validator=sonnet`, 2026-12-08, `results.csv` rows at `013a435`: kept, see Results |

## Results of 2026-12-08

These results were measured on the sample slice as it was before it was recorded again on 2027-01-02. They still explain the choices above, but a later row is not comparable with them, so a new comparison measures its own baseline first.

All rows are in `results.csv` at commit `013a435`, five runs per arm. The apply row at `484bc90` is a test run and is not counted.

| Case | Arm | Valid runs | Quality median (lowest) | Cost median (range) | Decision |
| --- | --- | --- | --- | --- | --- |
| validate | `orch=opus;code-validator=sonnet` (baseline) | 5 of 5 | 0.714 (0.714) | $1.14 ($1.10 to $1.39) | baseline |
| validate | `orch=sonnet;code-validator=sonnet` | 4 of 5 | 0.571 (0.571) | $0.66 ($0.55 to $0.72) | kept Opus: one run invalid, and its lowest quality is below the baseline's |
| validate | `orch=opus;code-validator=haiku` | 5 of 5 | 0.857 (0.714) | $0.84 ($0.78 to $0.95) | changed to Haiku: meets every part of the rule |
| apply | `orch=opus;task-applier=sonnet` (baseline) | 4 of 5 | 0.954 (0.939) | $3.66 ($2.33 to $4.37) | baseline |
| apply | `orch=opus;task-applier=haiku` | 4 of 5 | 0.833 (0.727) | $3.74 ($2.99 to $4.20) | kept Sonnet: one run invalid in each arm, its lowest quality is below the baseline's, and it costs no less |

Notes on these results:

- The `code-validator` change passes the cost test by a small margin: a median gap of $0.30 against a baseline range of $0.28. A new measurement could reverse it.
- The validate case holds two browser claims. In every Haiku run the Haiku validator drove `playwright-cli` and judged both correctly. The sample slice has no artboards, so judging a page against an artboard was not measured.
- One validate claim, the best-streak cache (`T-streaks-best-cache`), has a Verify line that does not say whether the saved value must be correct, so "met", "could not test" and "not met" are each defensible. The expected verdict was kept as committed, because changing it after seeing results would bias the comparison.
- The apply held-out tests assume a result shape (`{ ok, days }`) and a `bestStreak(state, habitId)` argument order that the slice does not state. Runs that chose another shape or passed the storage first lost those tests, which explains the 0.727 runs and most scores below 1. The comparison is not trusted until the tests or the slice are fixed.
- Every invalid run had an infrastructure cause: a dropped connection, a session that ended with no error, and the account's 5-hour usage limit.

The [report of 2026-12-08](reports/2026-12-08.md) gives the per-run and per-claim detail and explains why each model wins its place.

## How a change reaches the global copy

An agent file in `toolkit/agents/` changes the global copy in `~/.claude` only after a reinstall that the user approves. Editing the record or the agent file in the repo does not change what a session loads.

## When a model changes

Change a row only when, on one case, every run of the candidate and of the baseline is valid, each arm has at least five runs, no candidate run scores below the baseline's lowest quality, and the median cost gap is larger than the baseline's cost range (highest minus lowest cost). Fewer runs may explore but cannot change the record. List the results rows in the Evidence cell and change the agent file in the same commit. The [Benchmark wiki page](../../wiki/contributing/toolkit/Benchmark.md) describes how to run the cases.
