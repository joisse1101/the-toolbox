# Tasks

## 1. Hooks that survive bash

- [x] 1.1 Create `toolkit/tests/test_hooks_in_bash.py` with both layers of design.md: the check of what bash hands over, and the real runs with a table of blocked and allowed calls for every hook under `toolkit/commands` and `toolkit/agents`, including the `Write|Edit` hooks of the agents. Move `_find_bash()` out of `toolkit/tests/test_land_watch.py` into a shared helper module and use it in both. Verify: from `toolkit/`, `python -m pytest tests/test_hooks_in_bash.py tests/test_land_watch.py` fails only for `land.md`, `update-pr.md`, `write-pr.md` and `write-release.md`. Report the failing test names. (result: before the fix 12 failed, 85 passed, only for the four files; hooks run from a script file, not `bash -c`)
- [x] 1.2 In the hooks of `toolkit/commands/jois-git/land.md`, `update-pr.md`, `write-pr.md` and `write-release.md`, replace `[\x22\\\s]` with `[\x22\x5C\s]` and change nothing else in the pattern. Raise the patch version and `last_updated` of each file. Verify: from `toolkit/`, `python check_toolkit.py` and `python -m pytest tests/test_hooks_in_bash.py tests/test_land_command.py tests/test_pr_commands.py tests/test_write_release_command.py tests/test_triage_command.py`. (result: check_toolkit passed; test_hooks_in_bash 83 passed; the other four files 475 passed)
- [x] 1.3 Docs task: modified wiki/contributing/toolkit/Command-Details.md, with a short section for contributors on how a hook runs (bash first, then PowerShell), which characters bash changes, `\x5C` for a backslash, and the test that needs a blocked and an allowed call for each new hook. Verify: `python scripts/check_docs.py`. (result: docs check passed)

## 2. Whole change

- [x] 2.1 Run the project's test commands for the whole change and fix what fails. Verify: from `toolkit/`, `python check_toolkit.py` and `python -m pytest`; from the repo root, `python scripts/check_docs.py`. (result: check_toolkit passed; pytest 2060 passed in three parts, one part rerun after a time limit; docs check passed)
