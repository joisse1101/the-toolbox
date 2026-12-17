# Tasks

Apply after `check-playwright-in-ui-reviewer` and before `add-design-user-checkpoint`. Tasks 1.1 to 1.4 are run by the main interactive session, not by an apply subagent, because subagents cannot start agents and cannot create a claude.ai canvas.

## 1. Investigate (always)

- [x] 1.1 The main session creates a private claude.ai artifact as the mock canvas, with two mock artboards and mock content only; keep its link only in `.scratch/` and in conversation, never in a tracked file; verify that `git grep` finds no link in tracked files and that `.scratch/` is git-ignored.
- [x] 1.2 The main session dispatches one `artboard-reviewer` and one `ui-designer` (model sonnet) to read one mock artboard through the `Artifact` tool, in the foreground in this worktree; verify by a table with one row per agent: succeeded or failed, the call used, the error text, and whether `Artifact` was callable or only a name needing `ToolSearch`.
- [x] 1.3 The main session repeats 1.2 as a background run and from the main checkout, watching for a stalled permission prompt; verify by extending the table with run mode and any prompt seen. (Every subagent of this client runs in the background. The main checkout was not tested, because the cause was found.)
- [x] 1.4 For any failure, retry with the documented read arguments, with `out_dir` inside and outside `.scratch/artifacts/`, with `ToolSearch` added to a test copy of the agent's `tools:`, and, after listing the skills an interactive session offers and finding an artifact or canvas skill, with it under `skills:` in a test copy; verify by a verdict per candidate cause (ruled in, ruled out, not tested).
- [x] 1.5 Write the findings note `findings.md` in this change folder, stating plainly whether the failure reproduced and which setup; verify by reading it against the table.

## 2. Loud failure report that stops the loop (always)

- [x] 2.1 Edit `toolkit/agents/artboard-reviewer.md` so a failed read leads the report, lists artboard and reason, and the closing line is `done: <n> artboards read, <f> reads failed, <k> design problems, <j> request problems`; bump `version` to "1.1.0" and `last_updated` to "2026-12-17"; verify with a new format case and the version assert update (about line 96) in `toolkit/tests/test_design_agents.py` and `python -m pytest toolkit/tests/test_design_agents.py`.
- [x] 2.2 Edit `viewer/shared/guidelines/design-loop.md` only: add the rule that if a reviewer's `done:` line counts any failed read, the round is not clean, the loop stops and the failure is first in the report; then run `node viewer/scripts/sync-skill-logic.ts` (never edit the generated copies); verify that `python toolkit/check_toolkit.py` passes.

## 3. Fixes the findings call for (only the ones that apply)

- [x] 3.1 If the tool was deferred or missing for a subagent (for example `ToolSearch` is needed): fix the `tools:` line of all five agents that list `Artifact` (`artboard-reviewer`, `ui-designer`, `ui-reviewer`, `code-validator`, `task-applier`), and update the exact-list asserts: `toolkit/tests/test_design_agents.py` (about lines 82 and 87), `test_ui_reviewer.py` (about line 90), `test_code_validator.py` (about line 52), and `test_task_applier.py` (add a tools assert if it has none); bump the version and `last_updated` of each edited agent (`ui-reviewer` on top of 1.2.0); verify by the tests and a rerun of 1.2. (result: does not apply, see `findings.md`)
- [x] 3.2 The call was wrong (see `findings.md`): write both read calls into `artboard-reviewer.md`, `ui-designer.md`, `ui-reviewer.md`, `code-validator.md` and `task-applier.md`, report a missing tool only when the session has neither, and give `ui-designer.md` the version, edit, add and remove calls; bump `version` and `last_updated` of each; verify by a test that each file names both calls.
- [x] 3.2b In `toolkit/skills/jois-design/SKILL.md` and `toolkit/skills/jois-story-design/SKILL.md`, make the stop rule accept the `mcp__claude-artifacts__*` tools; say the same once in `viewer/shared/guidelines/design-loop.md` (version read: `get_artifact`) and sync; bump both skills; verify by the skill tests.
- [x] 3.3 If an artifact or canvas skill exists and preloading it fixed the read: add it under `skills:` of the affected agents and update the tests; verify by a rerun of 1.2. (result: does not apply, see `findings.md`)
- [x] 3.4 If a permission prompt was invisible: record the setup and the allow rule needed in the toolkit wiki page, run `python scripts/check_docs.py`; verify that it passes. (result: does not apply, see `findings.md`)
- [x] 3.5 If nothing reproduced: skip 3.1 to 3.4 and note it in the PR text. (result: does not apply, see `findings.md`)

## 4. Close

- [x] 4.1 Keep the agent tests consistent with every agent edit; verify with `cd toolkit; python check_toolkit.py; python -m pytest`.

## Left to the user

The private mock canvas is deleted only when the user says so. Its link is in no tracked file.

Results: the full toolkit, story-skill and viewer suites, lint, typecheck and the docs check passed. A live `artboard-reviewer` run on the new text, with one artboard that does not exist, led its report with the failed read and ended with `1 reads failed`.
