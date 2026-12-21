# Tasks

## 1. jois-story-plan

- [x] 1.1 In `toolkit/skills/jois-story-plan/SKILL.md`, add `mcp__claude-artifacts__read_file` to `allowed-tools`, and in the "Save the design copies" section name both read ways in step 1, say in steps 4 and 5 that a replacement-only session saves no copy (no `out_dir`, no write tool) and says so once, and report a missing tool only when the session has neither. Bump `version` and `last_updated`. Verify: `git diff` shows only those lines and `node --test toolkit/tests/story/plan-skill.test.mjs` still loads the skill.
- [x] 1.2 In `toolkit/tests/story/plan-skill.test.mjs`, add asserts that the skill names `Artifact` and `mcp__claude-artifacts__read_file`, lists the replacement tool in `allowed-tools`, and says no copy is saved with only the replacement tools. Verify: `node --test toolkit/tests/story/plan-skill.test.mjs` passes, and fails when the new wording is removed from a scratch copy of the skill.
- [x] 1.3 Docs task: modify `wiki/user-guide/viewer/Story-Skills.md` where the plan skill's design copies name only the Artifact tool. Verify: `python scripts/check_docs.py` passes.

## 2. jois-code commands

- [x] 2.1 In `toolkit/commands/jois-code/run.md` step 4, check for either `Artifact` or `mcp__claude-artifacts__read_file` and stop only when the session has neither. Bump `version` and `last_updated`. Verify: `git diff` shows only step 4 and the version lines.
- [x] 2.2 In `toolkit/commands/jois-code/validate.md`, make the sentence for an artboard with no copy name both read ways, as `toolkit/agents/code-validator.md` does. Bump `version` and `last_updated`. Verify: the sentence names `Artifact` and `mcp__claude-artifacts__read_file` and the neither-tool report.
- [x] 2.3 In `toolkit/tests/test_run_command.py`, add asserts that step 4 names both read ways and the neither-tool stop. Verify: `cd toolkit; python -m pytest tests/test_run_command.py` passes.
- [x] 2.4 Docs task: modify `wiki/contributing/toolkit/Command-Details.md` (the run command's Artifact tool check) and `wiki/user-guide/Story-To-Code.md` (the Artifact tool wording for an artboard with no copy and for a headless session). Verify: `python scripts/check_docs.py` passes.

## 3. jois-git write-issue

- [x] 3.1 In `toolkit/commands/jois-git/write-issue.md`, add `mcp__claude-artifacts__read_file` to `allowed-tools`, and rewrite the export step (items 3 and 4) so the replacement path reads each board, `project/canvas.json` and `bundle.css` with `read_file` and saves the text with `Write` under `.scratch/<name>-design/raw/`, and stops with a report only when the session has neither tool. Bump `version` and `last_updated`. Verify: `git diff` shows only those lines, and the bundle step 5 is unchanged.
- [x] 3.2 In `toolkit/tests/test_write_issue_command.py`, add asserts for the replacement tool in `allowed-tools`, both read ways in the export step, the `Write` save under `raw/`, and the neither-tool stop. Verify: `cd toolkit; python -m pytest tests/test_write_issue_command.py` passes.
- [x] 3.3 Found in the live read of a mock canvas: `read_file` wraps the text it returns in an `untrusted-document-...` tag that is not part of the file. In `toolkit/commands/jois-git/write-issue.md` export items 3 and 4, say each file is saved with `Write` without that tag, and add an assert for it to `toolkit/tests/test_write_issue_command.py`. Bump `version` to the next patch. Verify: `cd toolkit; python -m pytest tests/test_write_issue_command.py` passes.

## 4. Live test in the mock repo

- [x] 4.1 Build the mock repo at the stage before each edited stage: `toolkit\sample\story-to-code\build-mock-repo.ps1 -Stage designed -Reset` for plan, and `-Stage planned -Reset` for run and validate. Ask the user before reading any real canvas or creating a mock one (private, read only). Verify: `.scratch/mock-app/` exists on branch `sample` and holds the stage's `.plans/`.
- [x] 4.2 Reinstall each edited item at project scope with `toolkit\install\Install-Toolkit.ps1 -Scope project -Path .scratch/mock-app -Skill jois-story-plan -Force` and `-Command jois-code` and `-Command jois-git` (add `-Force`). Check which copy a session loads, because a global copy loads first. Never remove, rename or reinstall a global copy without asking the user. Verify: the installed copies in `.scratch/mock-app/.claude/` carry the new version numbers.
- [x] 4.3 Run each changed path with Claude started in `.scratch/mock-app/`, in a session without the `Artifact` tool: read one board of the mock canvas through `write-issue` (read with `read_file`, saved with `Write`, bundled), and check that plan and run report a missing tool only in a session with neither. Give a headless run its answers in the prompt. Verify: the raw board and the bundled `<stem>.html` exist under `.scratch/mock-app/.scratch/<name>-design/`, and each report matches the specs' scenarios. If the user declines a mock canvas, say which paths went untested. (result: in a session with only the replacement tools, `read_file` read the board, `canvas.json` and `bundle.css` of a private mock canvas with the canvas link as `slug`, `Write` saved them under `.scratch/<name>-design/raw/` and `bundle-artboard.mjs` exited 0 with a standalone `<stem>.html`. Found and fixed in 3.3: the tool wraps the text in an `untrusted-document-...` tag. Not run live: `jois-story-plan` and `/jois-code:run` in a session of their own (each needs a model session) and `write-issue` end to end (it creates a GitHub issue); those paths are covered by the wording tests only.)
- [x] 4.4 Run `node --test toolkit/tests/story/sample-stages.test.mjs` to see that the saved stages still pass the checkers. Verify: it passes. A failure from a format change needs the sample recorded again, which costs model tokens, so ask the user first.
- [x] 4.5 Remove what the test created under `.scratch/` (the mock repo and any design export). Verify: `.scratch/` holds nothing from this change, and `git status` shows no stray file.

## 5. Whole-change check

- [ ] 5.1 Run the project's test commands for the whole change and complete any fixes the failures need. Verify: `cd toolkit; python check_toolkit.py; python -m pytest` and `node --test toolkit/tests/story/*.test.mjs` both exit 0, and `python scripts/check_docs.py` passes.
