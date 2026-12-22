# Tasks

## 1. Unarchived-work check in the PR commands

- [x] 1.1 Add a `## Unarchived work` section to `toolkit/commands/jois-git/write-pr.md`, holding the finding rules, the warning, the one question, the archive stages, the restart and the stops of design.md and the specs. Verify: each scenario of `specs/toolkit-skills/spec.md` maps to a line of the section or of the step added in 1.2. (result: each spec scenario mapped by hand to the section or a step)
- [x] 1.2 In `write-pr.md`, run that section after step 2, add its warning lines to the step 7 presentation, add `Skill` and `AskUserQuestion` to `allowed-tools`, and set version 2.12.0 and `last_updated`. Verify: the file reads as one flow, and the step numbers that other text cites (step 5, step 7, step 8) still point at the same steps. (result: section run after step 2, warnings in step 7, steps not renumbered)
- [x] 1.3 Make the same changes in `update-pr.md` (section copied word for word, run after step 4, warnings in step 8, version 1.11.0). Verify: the two `## Unarchived work` sections are identical. (result: section-equality test passed, the two sections are identical)
- [x] 1.4 Add tests to `toolkit/tests/test_pr_commands.py`: the sections are identical, each command runs the check at its step, both allow the two tools, and the section offers both answers and requires the confirmation word still. Verify: the new tests fail against the old command files and pass against the new ones. (result: without pytest, a stand-in runner gave 134 passed on the new files and 9 failures, all new tests, on the old ones)
- [x] 1.5 Docs task: modified `wiki/contributing/toolkit/Command-Details.md`, modified `wiki/user-guide/toolkit/Task-Recipes.md`, modified `wiki/user-guide/Story-To-Code.md`. Say that `write-pr` and `update-pr` offer to archive pending work, and what counts as pending. Verify: `python scripts/check_docs.py` passes. (result: python scripts/check_docs.py passed)
- [x] 1.6 Run the toolkit's tests for the whole change and fix any failure. Verify: in `toolkit/`, `python check_toolkit.py` and `python -m pytest` through the project's `.venv` both exit 0. (result: check_toolkit.py exit 0, pytest 1405 passed, check_docs.py passed)

## Workflow follow-up

- Reinstall the two commands with `Install-Toolkit.ps1 -Command jois-git -Force`, only when the user asks, because it writes to `~/.claude`.
- Archive this change before opening its PR.
