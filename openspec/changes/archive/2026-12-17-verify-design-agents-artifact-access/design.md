# Design

## Context

The five agents that list `Artifact` have these `tools:` lines: `artboard-reviewer` is `Read, Grep, Glob, Artifact`; `ui-designer`, `ui-reviewer` and `code-validator` add `Bash`; `task-applier` adds `Edit`, `Write` and `Bash`. None lists `ToolSearch`. `artboard-reviewer.md` tells the agent to read with `action: read`, `path: project/<file>`, `out_dir` under `.scratch/artifacts/`, and to mark a failed read `could not check`. The cause of the report is unconfirmed; see proposal.md.

## Goals / Non-Goals

**Goals:**
- Find out, with evidence, whether and why an agent cannot read an artboard.
- Make a failed read impossible to miss, and stop the loop on one.

**Non-Goals:**
- No change to the canvas write path or the design loop's rounds.
- No fix for `playwright-cli` not being installed (separate change).
- No test against a real user canvas.

## Decisions

1. **Investigate before editing.** Task group 1 produces a findings note in the change folder; later groups are conditional on it. Alternative: patch the agent files for each suspect cause at once. Rejected, since it would hide which cause was real.
2. **Check on a private mock claude.ai canvas.** Agents read through the `Artifact` tool (`action: read`, `path: project/<file>`), which reads a claude.ai canvas, so a fixture folder in `.scratch/` tests nothing. The mock is a private artifact with two mock artboards and mock content only. The main interactive session creates it. Its link is kept only in `.scratch/` and in conversation, never in a tracked file. The main session also runs the dispatches (tasks 1.2 and 1.3), because subagents cannot start agents, so an apply subagent cannot do them. The runs: foreground, background, and from the main checkout. The record is a table, one row per agent, run mode and call. Alternative: a unit test. Rejected, because tool availability to a subagent cannot be tested without running one.
3. **Candidate causes and how each is ruled in or out.**
   - Deferred tool (most likely): tools can be deferred, so the session sees only the name and must load the schema with `ToolSearch` before calling. No agent's `tools:` line lists `ToolSearch`. If `Artifact` is deferred for subagents, none of the five agents can call it. Check: each agent reports whether it can call `Artifact` directly or sees only the name; retry with `ToolSearch` added to a test copy of the agent's `tools:`. If it is the cause, the fix covers all five agents.
   - Tool missing in a subagent: the agent lists its tools; the row says so.
   - Invisible permission prompt: a background run that stalls on the read, and the prompt text in the session.
   - Wrong first call: the read succeeds on a retry with the documented arguments.
   - `out_dir` problem: the same read with `out_dir` under `.scratch/` and then elsewhere in the project.
   - "No artifact skill" (the user's own words): list the skills an interactive session offers and check whether an artifact or canvas skill exists. If one does, try preloading it through `skills:` in a test copy of an agent and see whether the read then works.
4. **Loud failure is unconditional and stops the loop.** The `artboard-reviewer` `done:` line gains a count: `done: <n> artboards read, <f> reads failed, <k> design problems, <j> request problems`. The main-session rule goes into `viewer/shared/guidelines/design-loop.md`: if a reviewer's `done:` line counts any failed read, the round is not clean; stop the loop and put the failure first in the report. A test pins the line format. Alternative: keep `could not check` per artboard. Rejected, because a loop where nothing was read looks the same as a clean one.
5. **Skill or documented call: test first.** The user said the agent "doesn't have the artifact skill". Whether an artifact or canvas skill exists and helps is tested (decision 3), not rejected beforehand. If none exists or preloading does not help, document the call in the agent file, because each agent preloads one skill by design and a second costs context in every run.
6. **If `ToolSearch` is the fix, it goes on all five agents.** Task 3.1 then edits all five `tools:` lines and the exact-list asserts. Human decision: adding `ToolSearch` widens every agent's tool set; confirm it when the findings show it is needed.
7. **Version bumps are by hand.** `check_toolkit.py` checks only the format. `artboard-reviewer` goes 1.0.0 to 1.1.0 with `last_updated` 2026-12-17 (the `done:` line changes in every case), and `test_design_agents.py` (the `"1.0.0"` assert, about line 96, which covers the designer and the reviewer) is updated for the reviewer. `ui-reviewer.md` is also edited by `check-playwright-in-ui-reviewer`, which sets 1.2.0; this change bumps on top of that, only if it edits that file.
8. **Edit the loop text at its source.** Edit only `viewer/shared/guidelines/design-loop.md`, then run `node viewer/scripts/sync-skill-logic.ts`. Never edit the generated copies.

9. **Outcome of the check: name both tool sets.** See `findings.md`. `tools: Artifact` already gives an agent the replacement tools, so no `tools:` line changes and no agent gets `ToolSearch` (decision 6 does not apply). Each file that opens a link names both calls. The stop rule of the two design skills accepts either set. Alternative: replace `Artifact` by the new names. Rejected, because other sessions still have only `Artifact`.
10. **Out of scope, noted for a follow-up.** `jois-story-plan`, `/jois-code:run` and `/jois-git:write-issue` also name only the `Artifact` tool. They are not part of the design loop.

## Shared files with other changes

These files are also edited by `check-playwright-in-ui-reviewer` or `add-design-user-checkpoint`: `viewer/shared/guidelines/design-loop.md`, `toolkit/agents/ui-designer.md`, `toolkit/agents/ui-reviewer.md`, `toolkit/tests/test_design_agents.py`, `toolkit/tests/test_ui_reviewer.py`, `wiki/toolkit/Toolkit-Guide.md`, and the `design-loop` spec capability.

Apply order: `check-playwright-in-ui-reviewer` first, then this change, then `add-design-user-checkpoint`. Archive this change before `add-design-user-checkpoint`.

## Risks / Trade-offs

- The cause may not reproduce, since it may depend on the other device → say so in the findings note and ship only the loud failure report and the documented call.
- Dispatching real agents costs model tokens → one agent per kind, on Sonnet, against two tiny mock artboards.
- The `Artifact` tool cannot be limited to reads → unchanged; the "never publish" rule stays a written rule.

## Needs the user

- Which device or setup showed the failure (background run, worktree, the other machine) is unknown. This stays deferrable: the check covers all of them, and the user can name the setup later without changing the tasks.
- The private mock canvas is created by the main interactive session; no one else can do it.
- Adding `ToolSearch` to the agents (decision 6) widens all five; confirm if the findings call for it.
