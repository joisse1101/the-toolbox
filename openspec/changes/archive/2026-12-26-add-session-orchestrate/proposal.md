# Proposal

Depends on: none

## Why

Planning and design work goes well when one main session keeps the overview and each detailed task runs in its own session with the user. Today the user has to ask for that split again in every session. When they forget, or start with another skill's command, the main session does the work itself and fills its context. After a clear, the next session has also lost the goal, the order of work and the decisions, so the user cannot pick the mission up again.

## What Changes

- Add a skill, `/jois-session-orchestrate [tasks]`, that only the user can start. It makes the session the main one for the rest of the session:
  - it starts one sub-session per task that needs the user, uses subagents for lookups and checks, and does no task itself unless the user says so;
  - it lets one session at a time write to a shared thing;
  - it checks finished work, then recommends one next step, and stays silent when nothing is needed from the user.
- Keep the mission (goal, running work, waiting decisions, next steps, decisions made, work done) in `.scratch/orchestrate/mission.md`. Running the skill with no tasks reads that file, checks it against the real state and carries on.
- Print briefs to paste when the session has no tool that starts sessions, as in a terminal.
- Add tests of the skill's text, and the skill to the Toolkit Guide and Task Recipes.

Not in this change: unattended building of slices or changes (`/jois-code:run-slices` and `/jois-code:run` do that), `/jois-session-handover`, the always-loaded rules, the installer, and any install at global scope.

## Capabilities

### New Capabilities

- `session-orchestrate-skill`: how a main session splits work into sub-sessions, guides the user to the next step and keeps the mission in a file that a later session can resume from.

### Modified Capabilities

None.

## Impact

- New files: `toolkit/skills/jois-session-orchestrate/SKILL.md` and `toolkit/tests/test_orchestrate_skill.py`.
- Starting sub-sessions needs the session tools of the Claude desktop app. Without them the skill prints briefs.
- `Install-Toolkit.ps1` finds skill folders by itself and does not change.

Wiki pages:

- modified wiki/user-guide/toolkit/Toolkit-Guide.md
- modified wiki/user-guide/toolkit/Task-Recipes.md
