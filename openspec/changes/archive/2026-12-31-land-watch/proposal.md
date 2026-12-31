# Proposal

Depends on: land-docs-conflicts

## Why

The user has to start `/jois-git:land` again after every merge, or put it on a timer that starts a full Claude run every few minutes even when nothing merged. The user wants to start it once and only do the merges.

## What Changes

- After its run, `land` starts one background wait that polls the host with a small script. No Claude run happens while nothing changes.
- When a watched request leaves the open list, `land` runs its steps again, reports which request is ready to merge next, and waits again.
- The watch ends when no open request of the user is left, when the host cannot be reached for a while, or when the user says stop.
- `/jois-git:land once` does one run and starts no watch. `/loop <interval> /jois-git:land once` stays possible.
- The user still does every merge.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pr-stack-landing`: the timer requirement is replaced by the watch, and `once` is added.

## Impact

- `toolkit/commands/jois-git/land.md`
- `toolkit/tests/test_land_command.py` and a new `toolkit/tests/test_land_watch.py`
- The watch lives only as long as the session, and Claude Code can stop it when memory runs low.

Wiki pages:

- modified wiki/contributing/toolkit/Command-Details.md
- modified wiki/user-guide/toolkit/Toolkit-Guide.md
- modified wiki/user-guide/toolkit/Task-Recipes.md
- modified wiki/user-guide/Story-To-Code.md
