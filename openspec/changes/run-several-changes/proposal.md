# Proposal

## Why

`/jois-code:run change <name>` carries one OpenSpec change to a committed branch, so a user with several proposed changes must wait for each run to finish, create the next branch and start it by hand. This is the second of four steps towards a "take it away" hand-off, where an agreed plan is proposed and built without the user typing each stage.

## What Changes

- New form `/jois-code:run changes <a> <b> ...`, which takes several OpenSpec changes through apply, verify and archive in one run.
- A change names the changes it needs with a `Depends on:` line in its `proposal.md`. The run orders the changes by these lines, shows the order and asks once before it starts.
- Each change gets its own branch, `feat/<name>`. A branch starts from `main` (or `master`), or from a dependency's branch when the change depends on one.
- A blocked change does not end the run. Its dependents are skipped and the other changes still run.
- A blocked change's uncommitted edits are committed on its own branch as a work-in-progress commit, so they cannot leak into the next branch.
- The commit rule gains one exception: that work-in-progress commit is allowed while checks fail.
- The run ends with one summary per branch. It pushes nothing and opens no PR.
- The change form's advice about the model pair (Sonnet with the `/advisor` tool) is replaced by "run it in an Opus session", because `/advisor` is being deprecated.

## Capabilities

### New Capabilities

- `code-multi-change-run`: running several OpenSpec changes in dependency order, one branch each, with blocked changes isolated and dependents skipped.

### Modified Capabilities

- `code-change-run`: the model advice names an Opus session instead of the Sonnet and Opus advisor pair.
- `code-slice-run`: an argument that starts with `changes` is not read as a slice.
- `toolkit-coding-standards`: the commit rule allows the run's work-in-progress commit while checks fail.

## Impact

- `toolkit/commands/jois-code/run.md`: the new form, its front matter (description, version, `allowed-tools` with the git commands the form needs, including `git commit`) and the model advice.
- `toolkit/rules/jois-git-commit-hygiene.md`: the exception and a version bump.
- `toolkit/tests/test_run_command.py` and `toolkit/tests/test_commit_rule.py`.
- The installed copies of the command and the rule must be reinstalled together. An old rule refuses the work-in-progress commit.

Wiki pages:

- modified wiki/user-guide/toolkit/Task-Recipes.md
- modified wiki/user-guide/toolkit/Toolkit-Guide.md
- modified wiki/contributing/toolkit/Command-Details.md
- modified wiki/contributing/Workflow.md
