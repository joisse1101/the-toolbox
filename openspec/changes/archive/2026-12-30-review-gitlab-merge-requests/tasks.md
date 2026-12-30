# Tasks

## 1. Host and target

- [x] 1.1 In `toolkit/commands/jois-code/review.md`, add the Host section of design.md before "Steps", for a number target only, with its Calls table and GitLab's words. Add `Bash(git remote get-url:*)`, `Bash(git fetch:*)`, `Bash(git check-ignore:*)`, `Bash(git worktree:*)`, `Bash(glab auth status:*)` and `Bash(glab mr view:*)` to `allowed-tools`. In `toolkit/tests/test_review_command.py`, test that the subsections Reading the host, Classifying the host and Finding glab equal those of `write-pr.md`, and that the `glab` entries are exactly these two. Verify: these tests pass, and the comparison fails when one line is changed.
- [x] 1.2 In step 1 of the same file, read the number with the View call of the host, refuse `--comment` on a GitLab merge request with the message of the spec before any check, and fetch the target branch and the head, note the commit and make the throwaway checkout of design.md, stopping when the head cannot be fetched or the path is not ignored. Add a test for each instruction. Verify: the new tests and the existing ones in `test_review_command.py` pass.

## 2. Checks and report

- [x] 2.1 In steps 3, 5, 6 and 8, pass the commit range to `code-review` with the folder of the throwaway checkout, run the schema check on the same range with the paths in that folder, remove the checkout before the report also after a failure, say the static check was not run when the skill cannot review the range, and use GitLab's words in the report. Update the "Forms" line, the description and the rule about writing to GitHub to name both hosts, and raise `metadata.version` (minor) and `metadata.last_updated`. Add a test for each instruction. Verify: the new tests and the existing ones in `test_review_command.py` pass.
- [x] 2.2 Docs task: modified wiki/contributing/toolkit/Command-Details.md (the review paragraph: host check, commit range, throwaway checkout, `--comment` refused on GitLab) and the `/jois-code:review` row of wiki/user-guide/toolkit/Toolkit-Guide.md. Verify: `python scripts/check_docs.py` exits with 0.
- [x] 2.3 Run the project's test commands for the whole change and fix what fails. Verify: from `toolkit/`, `python check_toolkit.py` and `python -m pytest` exit with 0 with Python and pytest from the project's `.venv`, and `node --test` on `toolkit/tests/story/*.test.mjs` exits with 0.

## Workflow follow-up

- After the merge, the user reinstalls the `jois-code` commands with `Install-Toolkit.ps1`.
- The user tries `/jois-code:review <number>` once on a real GitLab project.
