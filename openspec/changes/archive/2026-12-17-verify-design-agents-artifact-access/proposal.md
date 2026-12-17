# Proposal

## Why

The user reports that a design-loop agent, probably `artboard-reviewer` and possibly `ui-designer` or `ui-reviewer`, cannot reach the artifact it must read, and said it "doesn't have the artifact skill". This is a suspicion, not a confirmed bug: in one real run the round-1 reviewers did return concrete findings, so reads worked there. If a read does fail, the reviewer's rules make it quiet (the artboard is marked `could not check` with a reason), so the loop can pass with nothing reviewed.

## What Changes

- Investigate first. Define a repeatable check on a private mock claude.ai canvas (two mock artboards, mock content only) that dispatches one `artboard-reviewer` and one `ui-designer` read and records whether each read worked, and why not when it did not. Agents read through the `Artifact` tool, which reads a claude.ai canvas, so a local fixture would test nothing. The canvas is created by the main interactive session, and its link stays only in `.scratch/` and in conversation, never in a tracked file.
- Rule the candidate causes in or out: the `Artifact` tool being deferred for subagents (the session sees only its name until `ToolSearch` loads its schema, and no agent lists `ToolSearch`), the tool missing in a subagent (background run, worktree), a permission prompt the user never sees, a wrong first call because no skill explains the read arguments, `out_dir` not writable, and the literal remark "no artifact skill" (does an artifact or canvas skill exist, and can an agent preload it).
- Act on what the check finds, and only on that: fix the `tools:` or `skills:` lines of all five agents that list `Artifact`, document the working read call in the agent files, and make a failed read loud: the reviewer's closing line counts failed reads and the main session stops the loop on any.
- Keep the agent tests consistent with any agent edit.
- What the check found (`findings.md`): the agents do get canvas tools, but in some sessions under other names (`mcp__claude-artifacts__*`) than the `Artifact` call their files describe, and the two design skills refuse to start there. The fix names both sets of tools; no agent needs `ToolSearch`.
- If the check shows every read works, change no agent behaviour except the loud failure report, and say the cause was not reproduced.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `design-loop`: a failed artboard read becomes a loud, counted failure that stops the loop; a design agent can be checked for artifact access with a mock canvas; the `artboard-reviewer` tools list may change if the check calls for it.

## Impact

- `toolkit/agents/artboard-reviewer.md` (always: `done:` line, version 1.1.0, `last_updated` 2026-12-17), and `ui-designer.md`, `ui-reviewer.md`, `code-validator.md`, `task-applier.md` (only if the check calls for it).
- `toolkit/tests/test_design_agents.py`, `test_ui_reviewer.py`, `test_code_validator.py`, `test_task_applier.py`.
- `viewer/shared/guidelines/design-loop.md` (the only file to edit by hand) and its generated copies, made by `node viewer/scripts/sync-skill-logic.ts`.
- `wiki/toolkit/Toolkit-Guide.md` if the tools lists or setup notes change.
- A private mock claude.ai canvas, mock content only; nothing real is read or published, and its link is in no tracked file.
- The `playwright-cli` install problem of the `ui-reviewer` is a separate change (`check-playwright-in-ui-reviewer`) and out of scope here.
