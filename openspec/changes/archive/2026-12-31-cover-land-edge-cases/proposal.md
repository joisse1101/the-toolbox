# Proposal

Depends on: fix-merge-block-hook

## Why

The hook of `/jois-git:land` looks for `git push`, so `git -C <folder> push --force`, with an option before the word push, gets past it. Three cases that `land` describes also have no test with real git: a failing docs check, a renamed file, and a merged request with no merge commit to start from. `land` pushes without asking, so each of these must be shown to push nothing.

## What Changes

- The hook of `land` also blocks a force push or a deleting push that has git options before the word `push`.
- Real-git tests cover the three cases and show that no branch moves when `land` has to stop.
- `land.md` changes only where a test shows that its text and git disagree.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pr-stack-landing`: the hook covers git options before `push`, and the tests cover the three cases.

## Impact

- `toolkit/commands/jois-git/land.md`
- `toolkit/tests/test_land_command.py`, `test_land_merge_update.py` and `test_hooks_in_bash.py`
- The same gap in `write-release` and in the agents' hooks stays as it is.

Wiki pages:

- modified wiki/contributing/toolkit/Command-Details.md
