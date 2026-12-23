# Tasks

## 1. Let the run be started and approved

- [x] 1.1 In `toolkit/commands/jois-code/run.md`, remove `disable-model-invocation`, replace the description with a short one that starts "Start only when the user asks or from /jois-code:take-it-away", and bump `version` and `last_updated`. Add `--approved` to the changes form ("Finding the names" and "The order question"), as the `code-multi-change-run` delta says. Verify by reading the file against that delta.
- [x] 1.2 Add `commands/jois-code/run.md` to `MODEL_STARTABLE_COMMANDS` in `toolkit/check_toolkit.py` and correct its comment. Update `toolkit/tests/test_run_command.py` and `toolkit/tests/test_check_toolkit.py`, with tests for the flag, the description and `--approved`. Verify that the updated tests assert each scenario of the two modified specs.
- [x] 1.3 Docs task: modified wiki/contributing/toolkit/Command-Details.md for the list of commands Claude may start and the `run` section (who starts it, `--approved`). Verify: `python scripts/check_docs.py` passes.

## 2. The take-it-away command

- [x] 2.1 Write `toolkit/commands/jois-code/take-it-away.md` with the front matter from design.md "Permissions" and the steps of the `code-take-it-away` spec, in this order: plan, project checks, check message, proposals, other artifacts, dependencies, validation, hand-over. Verify by reading it against every requirement of that spec.
- [x] 2.2 Add `toolkit/tests/test_take_it_away_command.py`, in the style of `test_run_command.py`: the flag, the exact allowed tools, no `git push` or `git commit`, and one test per requirement. Verify that each requirement of the spec has a test.
- [x] 2.3 Docs task: modified wiki/user-guide/toolkit/Toolkit-Guide.md (a row for the command), modified wiki/user-guide/toolkit/Task-Recipes.md (a recipe for handing over an agreed plan), modified wiki/contributing/toolkit/Command-Details.md (what the command does and refuses) and modified wiki/contributing/Workflow.md (one sentence). Verify: `python scripts/check_docs.py` passes.

## 3. Integration check

- [x] 3.1 Try the command live in a mock repo under `.scratch/` that has `openspec init`, a test command and a plan of three small changes, one depending on another. Install the two commands there at project scope, check which copy the session loads, and ask the user before any write to `~/.claude`. Verify that the run starts without a typed command, asks no order question, raises no permission prompt for its pre-approved tools and ends with one summary per branch. Record what was seen and what stayed unchecked in Command-Details.md.
- [x] 3.2 Run the project's test commands for the whole change and complete any fixes the failures need. Verify: from `toolkit/`, `python check_toolkit.py` and `python -m pytest` pass in the project's `.venv`, and `python scripts/check_docs.py` passes from the repo root.
