# Tasks

## 1. Command

- [x] 1.1 In `toolkit/commands/jois-git/write-issue.md`, step 5, items 3 and 4, describe the download of D1 in design.md for a session with no `Artifact` tool, with the `read_file` and `Write` text path as the fallback for a refused or empty download, and keep the rule about the wrapper tag and the stop when neither tool exists. Extend `allowed-tools` as D3 says and set `version` to 1.6.1 with today's `last_updated`. In `toolkit/tests/test_write_issue_command.py`, update the test on reading boards, the `allowed-tools` tests and the version test, and add asserts for the download and for reading only the printed paths. Verify: `python -m pytest toolkit/tests/test_write_issue_command.py` passes with the project's `.venv`.
- [x] 1.2 Docs task: modified wiki/contributing/toolkit/Command-Details.md. Say that the command downloads the files and writes them from text only when a download is refused. Verify: `python scripts/check_docs.py` passes.

## 2. Final check

- [x] 2.1 Run the project's test commands for the whole change and complete any fixes the failures need. Verify: `cd toolkit; python check_toolkit.py; python -m pytest`, `node --test <abs>/toolkit/tests/story/*.test.mjs` and `python scripts/check_docs.py` all exit 0.

## Workflow follow-up

- The user reinstalls the `jois-git` commands before the change reaches other projects.
