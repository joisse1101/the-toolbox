# Tasks

## 1. Resolve conflicts

- [ ] 1.1 Extend `toolkit/tests/test_land_merge_update.py` with real git cases that follow design.md: a standalone branch with a conflict is marked and one without is not; a conflict in one wiki page is resolved in a temporary worktree and pushed with the old remote head as an ancestor; the temporary commit with markers is not in the branch's history; the own-changes check leaves out only the conflicting page and still sees a changed code line; a delete on one side is not a content conflict; two branches that solved a wiki conflict differently are resolved with the content of both, while the same case in a code file still stops; no worktree is left after a success or a stop; the user's uncommitted edit is untouched. Verify: from `toolkit/`, `python -m pytest tests/test_land_merge_update.py`.
- [ ] 1.2 Change `toolkit/commands/jois-git/land.md` as design.md says: mark conflicting standalone requests, define docs pages, resolve in `.scratch/land/<number>`, run the project's docs check, publish, or show the proposed fix and wait for the word. Add the resolved pages and what was kept to the summary. Add the calls the steps need to `allowed-tools`, including `git worktree`, `git add`, `git write-tree`, `git check-ignore` and editing under `.scratch/land/`. Keep the `## Host` and `## Old base` sections unchanged. Raise the version. Verify: from `toolkit/`, `python check_toolkit.py`.
- [ ] 1.3 Add text tests to `toolkit/tests/test_land_command.py` for the docs definition, the code conflict stop, the contradiction stop, the failed docs check, the worktree removal and the ignored `.scratch/` check. Verify: from `toolkit/`, `python -m pytest tests/test_land_command.py`.
- [ ] 1.4 Docs task: modified wiki/contributing/toolkit/Command-Details.md, modified wiki/user-guide/toolkit/Toolkit-Guide.md and modified wiki/user-guide/toolkit/Task-Recipes.md, with what is resolved without asking and what waits. Verify: `python scripts/check_docs.py`.

## 2. Change the commit rule

- [ ] 2.1 Extend the land exception in the Push section of `toolkit/rules/jois-git-commit-hygiene.md` to a conflict resolved in docs pages only, raise its version and add a test to `toolkit/tests/test_commit_rule.py`. Verify: from `toolkit/`, `python -m pytest tests/test_commit_rule.py`.
- [ ] 2.2 Docs task: modified wiki/user-guide/toolkit/Rules.md. Verify: `python scripts/check_docs.py`.

## 3. Whole change

- [ ] 3.1 Run the project's test commands for the whole change and fix what fails. Verify: from `toolkit/`, `python check_toolkit.py` and `python -m pytest`; from the repo root, `python scripts/check_docs.py`.
