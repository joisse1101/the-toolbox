# Tasks

## 1. Command

- [x] 1.1 In `toolkit/commands/jois-git/write-issue.md`, step 5, replace the exit code 3 text with the two choices of D1 in design.md, add an item for a reply that continues (zip the files as in item 6, run the step 6 scan, ask again only for a leftover not named before), and offer the same choices when the `--scan-only` run of a given zip exits 3. Keep the rule that the command never claims it can run the export. Update `toolkit/tests/test_write_issue_command.py` for both choices, the zip case and the rule that a secret still blocks. Verify: `python -m pytest toolkit/tests/test_write_issue_command.py` passes with the project's `.venv`.
- [x] 1.2 In the same file, add the `Incomplete:` line of D3 to the design block rules and to the Feature template as an optional line after the table, have the criterion of an incomplete file leave the missing part out, and say in step 7 that the choice to continue is not the confirmation word. Set `version` to 1.6.0 with today's `last_updated`. Add an assert for each and update the version test. Verify: `python -m pytest toolkit/tests/test_write_issue_command.py` passes, including the test that the file holds no claude.ai link.
- [x] 1.3 Docs task: modified wiki/contributing/toolkit/Command-Details.md. Describe the two choices, the repeat for a zip that still holds a leftover, and the line about incomplete files. Verify: `python scripts/check_docs.py` passes.

## 2. Final check

- [x] 2.1 Run the project's test commands for the whole change and complete any fixes the failures need. Verify: `cd toolkit; python check_toolkit.py; python -m pytest`, `node --test <abs>/toolkit/tests/story/*.test.mjs` and `python scripts/check_docs.py` all exit 0.

## Workflow follow-up

- The user reinstalls the `jois-git` commands before the change reaches other projects.
