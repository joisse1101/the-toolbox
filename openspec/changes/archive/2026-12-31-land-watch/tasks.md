# Tasks

## 1. Watch for the next merge

- [x] 1.1 Add a Watch section to `toolkit/commands/jois-git/land.md` as design.md says: the wait for each host, the repeat of the steps, the three ends and their messages, one wait per session, no wait after a full list, and the argument `once`. Replace the watcher line of the summary, and say there that the watch lasts as long as the session and pushes unchanged updates without asking. Add `argument-hint`, the tool that stops a background task and what else the section needs to the front matter. Keep `disable-model-invocation: true`, the hook and the `## Host` and `## Old base` sections unchanged. Raise the version. Verify: from `toolkit/`, `python check_toolkit.py`.
- [x] 1.2 Create `toolkit/tests/test_land_watch.py`. It takes each host's wait script out of `land.md`, replaces the 60 seconds with a very short sleep and runs it in bash with a stub `gh` or `glab` first on PATH, made under `tmp_path`. Cover: a request that leaves the list ends the wait with its number; an unchanged list keeps it waiting; one failed read followed by a good one does not end it; 30 failed reads end it with the last error. Give every run a timeout of a few seconds, skip with a reason when no bash is found, and call no real host. Verify: from `toolkit/`, `python -m pytest tests/test_land_watch.py`.
- [x] 1.3 Add text tests to `toolkit/tests/test_land_command.py` for `once`, one wait per session, the end messages and the summary lines, and update the test of the old `/loop` line. Verify: from `toolkit/`, `python -m pytest tests/test_land_command.py`.
- [x] 1.4 Docs task: modified wiki/contributing/toolkit/Command-Details.md, modified wiki/user-guide/toolkit/Toolkit-Guide.md, modified wiki/user-guide/toolkit/Task-Recipes.md and modified wiki/user-guide/Story-To-Code.md, with one start per stack, how to stop the watch, `once`, and when the watch ends. Verify: `python scripts/check_docs.py`.

## 2. Whole change

- [x] 2.1 Run the project's test commands for the whole change and fix what fails. Verify: from `toolkit/`, `python check_toolkit.py` and `python -m pytest`; from the repo root, `python scripts/check_docs.py`.
