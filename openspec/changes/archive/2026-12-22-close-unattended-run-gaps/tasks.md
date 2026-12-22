# Tasks

## 1. Command

- [x] 1.1 In `toolkit/commands/jois-code/run.md`, add `Write` and `Edit` for `**/openspec/changes/archive/*/decisions.md` to `allowed-tools`, and update `ALLOWED_TOOLS` in `toolkit/tests/test_run_command.py` to match. Verify: the two front-matter entries and the test list are the same, in the same order.
- [x] 1.2 In the change form of `run.md`, add the tree check to "Before the first stage of a change": stop on an edit or untracked file outside `openspec/changes/` unless the branch is `feat/<name>`, and skip it for an archived change. Add a test for it. Verify: the new test reads the stop and both exceptions.
- [x] 1.3 In the change form of `run.md`, add a section that says what the run commits before verify and after archive, which files are whose, the commit form and the stop on a refused commit, and point the change loop to it before the stage table's archived rows. Add tests. Verify: each scenario of "Run commits what a stage leaves uncommitted" has its sentence in the section.
- [x] 1.4 Rewrite the sentences of `run.md` that say the change forms never commit or commit only the `wip` commit, limit "blocked at archive" to files that are not archive's own, add leftover files to the final summary, and bump `version` and `last_updated`. Update the affected tests. Verify: a search of `run.md` for `commit` finds no sentence that contradicts the new section.
- [x] 1.5 Docs task: modified `wiki/user-guide/toolkit/Task-Recipes.md`, modified `wiki/user-guide/toolkit/Toolkit-Guide.md`, modified `wiki/contributing/toolkit/Command-Details.md`. Say who commits, the new tree check of `run change`, and the archived `decisions.md` permission. Verify: `python scripts/check_docs.py` passes.

## 2. Trial and tests

- [x] 2.1 Build a mock repo under `.scratch/` with mock changes and no apply or archive guidance, copy the edited `run.md` into it under a command name no global copy has, and run `run change` and `run changes` headless with `--model sonnet` and `--strict-mcp-config`, keeping slash commands on. Keep the user's global rules and settings out of the session (assumed: `--setting-sources project` does this; check it first). Include one change that leaves a file after archive. Verify: `git log` shows the work and archive commits, the blocked change has its `wip` commit and `decisions.md` bullet, and the session output reports no permission denial for that file.
- [x] 2.2 Run the project's own test commands and fix any failure. Verify: in `toolkit/`, `python check_toolkit.py` and `python -m pytest` both exit 0, run through the project's `.venv`.
