# Tasks

## 1. Commit rule exception

- [x] 1.1 In `toolkit/rules/jois-git-commit-hygiene.md`, add the exception for the work-in-progress commit of a blocked change in `/jois-code:run changes` under "Checks and message", and bump `version` to 2.1.0 (spec `toolkit-coding-standards`). Add a test to `toolkit/tests/test_commit_rule.py` that the section names the command, the change's own branch and `wip`. Verify: the new test fails without the rule text and passes with it.

## 2. The changes form

- [x] 2.1 In `toolkit/commands/jois-code/run.md`, make an argument that starts with the word `changes` follow a new section "The changes form", and write its finding of names, `Depends on:` ordering, checks before the first stage, order question and branch preparation (spec `code-multi-change-run`, design "Change folders are restored", "Stacking uses one parent", "State comes from the branches"). Add the allowed tools `git switch`, `git restore --source=`, `git add`, `git commit`, `git merge-base`, `git ls-tree` and `git worktree list`, update the description, and bump `version` to 1.5.0. Verify: tests in `test_run_command.py` cover each check, the ordering, the branch start points and the new tool list; `test_no_commit_or_push_tool` now forbids only push tools and limits `git commit` to the wip commit.
- [x] 2.2 In the same section, write the per-change loop, the isolation of a blocked change, the whole-run stops and the per-branch summary. Change the rules of the change form that say the run never commits and writes only two things, so they name this exception. Verify: tests cover the wip message, the excluded change folders, the skipped dependents, the three whole-run stops, the summary fields and that nothing is pushed.
- [x] 2.3 Replace the "Model pair" section with the Opus session advice (spec `code-change-run`) and replace `test_model_pair_is_said_once_without_asking`. Verify: `run.md` no longer holds `/advisor`, and the new test passes.
- [x] 2.4 Docs task: modified wiki/user-guide/toolkit/Task-Recipes.md, modified wiki/user-guide/toolkit/Toolkit-Guide.md, modified wiki/contributing/toolkit/Command-Details.md, modified wiki/contributing/Workflow.md. Describe the changes form, the `Depends on:` line, the wip commit, and replace every `/advisor` mention with the Opus session advice. Verify: `python scripts/check_docs.py` passes and no page under `wiki/` mentions `/advisor`.

## 3. Checks

- [x] 3.1 Try the form in a mock repo under `.scratch/` with three small OpenSpec changes, one depending on another and one made to block, with the command and the rule installed at project scope only. Ask the user before this test: it costs model tokens, and a global commit rule without the exception also loads and may refuse the wip commit, and changing it writes to `~/.claude`. Verify: the branches, the wip commit and the skipped dependent match the spec, or the report says which step was not tried.
- [x] 3.2 Run the project's test commands and fix any failure. Verify: `python toolkit/check_toolkit.py`, `python -m pytest` in `toolkit/`, `node --test` on `toolkit/tests/story/*.test.mjs`, and `python scripts/check_docs.py` all exit 0.

## Workflow follow-up

- Reinstall the run command and the commit rule together after the PR merges.
- Next in the plan: `take-it-away`.
