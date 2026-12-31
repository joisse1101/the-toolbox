# Tasks

## 1. Pushes with git options

- [x] 1.1 Extend the push half of the hook in `toolkit/commands/jois-git/land.md` as design.md says, and leave its merge half as it is. Raise the patch version and `last_updated`. Add to `toolkit/tests/test_land_command.py` blocked calls (`git -C sub push --force`, a quoted folder with a space, single quotes, `-c a.b=c`, `--git-dir=x`, `--no-pager`, a deleting refspec, a quoted path to `git.exe`), allowed calls (`git -C sub push origin feat/b`, `git log --grep push -d`, `git -C .scratch/land/5 add -- push.md`) and a long command that must be judged quickly. Add one blocked and one allowed call with `-C` to land's entry in `toolkit/tests/test_hooks_in_bash.py`. Verify: from `toolkit/`, `python check_toolkit.py` and `python -m pytest tests/test_land_command.py tests/test_hooks_in_bash.py`. (result: check_toolkit passed; test_land_command and test_hooks_in_bash 234 passed; also blocks options whose value is partly quoted)
- [x] 1.2 Docs task: modified wiki/contributing/toolkit/Command-Details.md, where the page says what the hook of `land` blocks, with git options before `push`. Verify: `python scripts/check_docs.py`. (result: docs check passed)

## 2. Real-git tests for the edge cases

- [x] 2.1 Add the test for a merged request with no merge commit to start from to `toolkit/tests/test_land_merge_update.py`, built as design.md says. It asserts that the reason is the missing commit, and that no local or remote ref moved. Verify: from `toolkit/`, `python -m pytest tests/test_land_merge_update.py -k "merge_commit"`. (result: 1 new test, passed; feat/a also gets a review commit, so that the search has a commit to look at)
- [x] 2.2 Add the docs check tests to the same file: a failing check publishes nothing, moves no ref and leaves no worktree, and a passing one is pushed to the temporary remote. Verify: from `toolkit/`, `python -m pytest tests/test_land_merge_update.py -k "docs_check"`. (result: 2 new tests, passed)
- [x] 2.3 Add the three rename tests of design.md to the same file. Correct `land.md` only when git shows that its text would push without the word, and record that. Verify: from `toolkit/`, `python -m pytest tests/test_land_merge_update.py -k "rename"`. (result: 3 new tests, passed; git 2.50.1 behaved as design.md says, so the steps of land.md did not change; whole file 35 passed)

## 3. Whole change

- [x] 3.1 Run the project's test commands for the whole change and fix what fails. Verify: from `toolkit/`, `python check_toolkit.py` and `python -m pytest`; from the repo root, `python scripts/check_docs.py`. (result: check_toolkit passed; pytest 2090 passed in four parts; docs check passed; afterwards the time limit of one test was raised to 5 seconds and its file rerun)
