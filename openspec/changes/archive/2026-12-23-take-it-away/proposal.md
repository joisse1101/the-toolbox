# Proposal

## Why

After a user has explored a piece of work with Claude and agrees with the plan, they still type `/opsx:propose` for every change and then `/jois-code:run changes`. This is the third of four steps towards a "take it away" hand-off, where the agreed plan is proposed and built without the user typing each stage.

## What Changes

- New command `/jois-code:take-it-away`. It reads the plan from the conversation, splits it into OpenSpec changes, writes each change's artifacts with the `openspec` command-line tool and starts the run of them.
- Before it writes anything, it lists the changes, their order and every open decision in one message. It asks only when a decision is open.
- After that message it asks no planning question. It picks a default and logs it in the change's `decisions.md`.
- It writes every `proposal.md`, with its `Depends on:` line, before any other artifact.
- A change that still fails the strict OpenSpec check is left out, with the changes that depend on it, and the rest run.
- `/jois-code:run` can now be started by Claude, so the new command can hand over to it. Its description says to start it only when the user asks or from `/jois-code:take-it-away`, and is shortened, because it now loads into every session.
- `/jois-code:run changes --approved <a> <b> ...` prints the run order and asks no order question. Only the new command passes `--approved`.

The fourth step, an optional critic agent that checks the proposals against the plan, is not part of this change.

## Capabilities

### New Capabilities

- `code-take-it-away`: turning a plan agreed in the conversation into OpenSpec changes and running them without further review by the user.

### Modified Capabilities

- `code-multi-change-run`: the order question is skipped when the run is started with `--approved`.
- `toolkit-skills`: `jois-code:run` joins the commands that may omit `disable-model-invocation`.

## Impact

- `toolkit/commands/jois-code/take-it-away.md`: new.
- `toolkit/commands/jois-code/run.md`: front matter and the changes form.
- `toolkit/check_toolkit.py`: the list of commands Claude may start.
- `toolkit/tests/`: `test_take_it_away_command.py` (new), `test_run_command.py`, `test_check_toolkit.py`.
- Claude can now start a run without the user typing it. The run still pushes nothing and opens no PR.
- The installed copies of both commands must be reinstalled together, because an old `run.md` refuses to be started by Claude.

Wiki pages:

- modified wiki/user-guide/toolkit/Task-Recipes.md
- modified wiki/user-guide/toolkit/Toolkit-Guide.md
- modified wiki/contributing/toolkit/Command-Details.md
- modified wiki/contributing/Workflow.md
