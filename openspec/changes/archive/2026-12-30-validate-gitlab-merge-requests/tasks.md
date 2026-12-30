# Tasks

## 1. Testing agent

- [x] 1.1 In `toolkit/agents/code-validator.md`, extend the hook expression to block `glab` as design.md says, add `glab` to the "Never" list, say "GitHub or GitLab" in the description and the hook message, and raise `metadata.version` and `metadata.last_updated`. In `toolkit/tests/test_code_validator.py`, add `glab mr view 1`, `ls; glab issue view 2`, the quoted full path with `.exe` and the full path without it to `BLOCKED_COMMANDS`, and `echo glab` to `ALLOWED_COMMANDS`. Verify: the new blocked cases fail with the old expression and every case passes with the new one.
- [x] 1.2 Docs task: modified wiki/contributing/toolkit/Task-Agent.md (the hook blocks `glab` too, and the PR form covers a GitLab merge request) and the `code-validator` row of wiki/user-guide/toolkit/Toolkit-Guide.md. Verify: `python scripts/check_docs.py` exits with 0.

## 2. The command

- [x] 2.1 In `toolkit/commands/jois-code/validate.md`, add the Host section of design.md before "Steps", for the PR form only, with its Calls table. Add `Bash(git remote get-url:*)`, `Bash(glab auth status:*)`, `Bash(glab mr view:*)`, `Bash(glab mr issues:*)` and `Bash(glab issue view:*)` to `allowed-tools`. In `toolkit/tests/test_validate_command.py`, test that the subsections Reading the host, Classifying the host and Finding glab equal those of `write-pr.md`, that the table names each call, that the `glab` entries are exactly these four, and that no entry allows `glab api`. Verify: these tests pass, and the comparison fails when one line is changed.
- [x] 2.2 In the same file, make steps 3 to 7 use the table: read the merge request and its closing issues, name an issue that cannot be read and go on, compare the merge request's author in step 4 with only the read calls allowed before the yes, fetch the head ref in step 5 and stop when it is gone, use `target_branch` in step 6, and use GitLab's words in the report. Update the "Forms" line, the description and the rule about writing to GitHub to name both hosts, and raise `metadata.version` (minor) and `metadata.last_updated`. Add a test for each of these instructions. Verify: the new tests and the existing ones in `test_validate_command.py` pass.
- [x] 2.3 Docs task: modified wiki/contributing/toolkit/Command-Details.md (the validate paragraph: host check, calls, head ref) and the `/jois-code:validate <PR number>` row of wiki/user-guide/toolkit/Toolkit-Guide.md. Verify: `python scripts/check_docs.py` exits with 0.
- [x] 2.4 Run the project's test commands for the whole change and fix what fails. Verify: from `toolkit/`, `python check_toolkit.py` and `python -m pytest` exit with 0 with Python and pytest from the project's `.venv`, and `node --test` on `toolkit/tests/story/*.test.mjs` exits with 0.

## Workflow follow-up

- After the merge, the user reinstalls the `jois-code` commands and the `code-validator` agent with `Install-Toolkit.ps1`.
- The user tries `/jois-code:validate <number>` once on a real GitLab project.
