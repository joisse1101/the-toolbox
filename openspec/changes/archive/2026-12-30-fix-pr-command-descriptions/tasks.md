# Tasks

## 1. Descriptions

- [x] 1.1 In `toolkit/tests/test_pr_commands.py`, add a parametrized test that the `description:` line of `write-pr.md`, `update-pr.md` and `land.md` contains both `GitHub` and `GitLab merge request`. Verify: the test fails for all three files before task 1.2.
- [x] 1.2 Reword the `description:` line of `toolkit/commands/jois-git/write-pr.md`, `update-pr.md` and `land.md` as design.md says, keep the rest of each line, and raise `metadata.version` (patch) and `metadata.last_updated` in each file. Verify: the test of task 1.1 passes for the three files.
- [x] 1.3 Run the project's test commands for the whole change and fix what fails. Verify: from `toolkit/`, `python check_toolkit.py` and `python -m pytest` exit with 0, with Python and pytest from the project's `.venv`.

## Workflow follow-up

- After the merge, the user reinstalls the `jois-git` commands with `Install-Toolkit.ps1`.
