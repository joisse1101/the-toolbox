# Proposal

## Why

`/jois-code:run change <name>` was written against OpenSpec 1.16, where the stages are the commands `opsx:apply`, `opsx:verify` and `opsx:archive`. OpenSpec 2.x installs them as the skills `openspec-apply-change`, `openspec-verify-change` and `openspec-archive-change` instead. The skills live in a shared skills folder and are linked into `~/.claude/skills/`, and there is no `opsx:verify` command. As a result, on a machine with OpenSpec 2.4.1 the run cannot start verify. Its install check also fails: Glob does not follow the linked skill folders, and a read of the user's `~/.claude` folder is blocked when the user's settings block reads outside the project. Either way the run says verify is missing even when it is installed. This must be fixed before the change form ships.

## What Changes

- The change form starts each stage as the OpenSpec 2 skill when that is installed (`openspec-apply-change`, `openspec-verify-change`, `openspec-archive-change`). It falls back to the OpenSpec 1 command (`opsx:apply`, `opsx:verify`, `opsx:archive`) only when the skill is missing and the command is there.
- The install check reads no file. A stage counts as installed when the session's list of available skills names it, as `openspec-<stage>-change` or, for OpenSpec 1, `opsx:<stage>`. That list is what the Skill tool can start, and the check needs no read outside the project, which a user's settings may block.
- The advice for a missing verify says to add verify in `openspec config profile` and then to run `openspec update` from a folder that holds `openspec/`. The picker needs an interactive terminal.
- Unchanged: the stage order, the fix rounds, archive's run mode (the argument `<name> run`), the decision log and the final summary. The 2.x skills still read the guidance in `openspec/config.yaml`, take the change name as their argument and report verify issues as CRITICAL, WARNING or SUGGESTION.
- Not in scope: renaming the other toolkit commands and wiki pages that tell the user to type `/opsx:apply` or `/opsx:archive` by hand. Those still work for OpenSpec 1 users, and a separate change can update them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `code-change-run`: the stages are found and started as OpenSpec 2 skills, with OpenSpec 1 commands as a fallback, and the install check uses the session's skill list.

## Impact

- `toolkit/commands/jois-code/run.md`: the change form's install check, the way it starts a stage, the verify advice and the `metadata.version` (1.3.1). Its allowed tools are unchanged.
- `toolkit/tests/test_run_command.py`: the tests for the stage names and the install check.
- An installed copy changes only after the user reinstalls the toolkit.

Wiki pages:

- modified wiki/toolkit/Command-Details.md
- modified wiki/toolkit/Toolkit-Guide.md
- modified wiki/Workflow.md
- modified wiki/toolkit/Task-Recipes.md
