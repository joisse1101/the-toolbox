# Proposal

Depends on: none

## Why

A main session that runs for hours or days reports its progress as many small messages, so the user loses track of what is done, what is running and what comes next. The facts exist in git, the slice folders, the backlog and the OpenSpec changes, but nothing puts them in one short view for the session the user is in.

## What Changes

- Add a skill, `/jois-session-status [names]`, that only the user can start. It prints one short report of the current session: the goal, what needs the user, the sub-sessions, three tables (slices, planning, OpenSpec changes) and one next step. A part with nothing in it is left out.
- Add a read-only script that the skill runs. It reads the files and git and prints only the finished table rows, so that the raw material never enters the session's context.
- The report covers the work of this session. Everything else is one line with counts.
- When the conversation and git disagree, the report follows git and says so.
- The main session writes the report itself and starts no agent, because what needs the user often exists only in the conversation.

Not in this change: a report that prints by itself, a report of several sessions or projects at once, finding out why something is stuck, and any change to `/jois-code:run-slices status`, `/jois-session-orchestrate` or the viewer.

## Capabilities

### New Capabilities

- `session-status-report`: what the status report of a session shows, where each fact comes from, how it is kept short and what it says when a source cannot be read.

### Modified Capabilities

None.

## Impact

- New files: `toolkit/skills/jois-session-status/SKILL.md`, its script files, and tests in `toolkit/tests/` and `toolkit/tests/story/`.
- The slice and planning tables use scripts of the installed `jois-story-plan` skill. Without it the report says so and still shows the rest. That skill does not change.
- No new dependency. `Install-Toolkit.ps1` finds skill folders by itself and does not change.

Wiki pages:

- modified wiki/user-guide/toolkit/Toolkit-Guide.md
- modified wiki/user-guide/toolkit/Task-Recipes.md
