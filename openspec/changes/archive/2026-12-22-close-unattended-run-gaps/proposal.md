# Proposal

## Why

The change forms of `/jois-code:run` have two gaps that matter when nobody is watching the run (issue 225). Its `allowed-tools` do not cover an archived change's `decisions.md`, and `run.md` says the run never commits although who commits the work depends on which guidance and rules happen to be installed.

## What Changes

- The run may write and edit `decisions.md` in an archived change folder without a permission prompt.
- The run commits whatever apply or archive leaves uncommitted, so the result is the same with or without the apply and archive guidance. This covers `run change` and `run changes`.
- `run change` stops before its first stage when the tree holds edits outside `openspec/changes/`, unless the current branch is `feat/<name>`. **BREAKING**: a run that starts today on a dirty tree will now stop.
- In `run changes`, a change is blocked at archive only for leftover files that are not archive's own.
- The final summary of `run change` names any file left uncommitted.
- The slice form does not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `code-change-run`: the run commits what its stages leave uncommitted, checks the tree before the first stage, and logs to an archived change without a prompt.
- `code-multi-change-run`: which leftover files block a change after archive.

## Impact

- `toolkit/commands/jois-code/run.md`: front matter and the two change forms.
- `toolkit/tests/test_run_command.py`: the expected `allowed-tools` and command text.
- Users reinstall the command with `Install-Toolkit.ps1 -Command jois-code`.

Wiki pages:

- modified wiki/user-guide/toolkit/Task-Recipes.md
- modified wiki/user-guide/toolkit/Toolkit-Guide.md
- modified wiki/contributing/toolkit/Command-Details.md
