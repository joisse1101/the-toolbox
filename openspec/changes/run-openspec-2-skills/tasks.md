# Tasks

## 1. Find and start the OpenSpec 2 skills

- [x] 1.1 In `toolkit/commands/jois-code/run.md`, change the change form's "Stages installed" check so a stage counts as installed when the session's list of available skills names `openspec-<stage>-change` (OpenSpec 2) or `opsx:<stage>` (OpenSpec 1), with no Glob and no file read, and say why (Glob does not follow linked skill folders, and a user's settings may block reads outside the project). Remember per stage which name was found, the skill when the list names both. For a missing verify, say to add verify in `openspec config profile` and then run `openspec update` from a folder that holds `openspec/`, and that the run runs neither. Verify: the section names both names per stage and no Glob or Read for the stages.
- [x] 1.2 In the same file, start each stage by the name found in 1.1: `openspec-apply-change`, `openspec-verify-change` and `openspec-archive-change` for OpenSpec 2, and `opsx:apply`, `opsx:verify` and `opsx:archive` for OpenSpec 1. Archive still gets the argument `<name> run`. Say once near the top of the change form that apply, verify and archive mean the stage in either form, and refer to the stages by those words elsewhere. Bump `metadata.version` to 1.3.1 and set `last_updated`, and say OpenSpec 2 in the description where it names the stages. Verify: `python check_toolkit.py` passes from `toolkit/`.
- [x] 1.3 Update `toolkit/tests/test_run_command.py`: the install check uses the session's skill list and reads no file, the skill is preferred over the command, archive starts with `run` in both forms, and the verify advice names both openspec commands and the folder with `openspec/`. Keep every other test passing. Verify: `python -m pytest tests/test_run_command.py` passes from `toolkit/`.
- [x] 1.4 Docs task: modified wiki/toolkit/Command-Details.md, modified wiki/toolkit/Toolkit-Guide.md, modified wiki/Workflow.md and modified wiki/toolkit/Task-Recipes.md. Where these pages describe `/jois-code:run change <name>`, name the stages as the OpenSpec 2 skills with the OpenSpec 1 commands as a fallback, and in the recipe's verify step say to run `openspec update` from a folder that holds `openspec/`. Leave the manual `/opsx:apply` and `/opsx:archive` recipes as they are. Verify: `python scripts/check_docs.py`.

## 2. Check the whole change

- [ ] 2.1 Run the toolkit's test commands for the whole change and fix any failure they show. Verify: from `toolkit/`, `python check_toolkit.py` and `python -m pytest tests/test_run_command.py tests/test_commit_rule.py tests/test_apply_guidance.py` pass, and `python scripts/check_docs.py` passes from the repo root.

## Workflow follow-up

- Reinstall the run command with `Install-Toolkit.ps1` before trying `/jois-code:run change <name>`.
