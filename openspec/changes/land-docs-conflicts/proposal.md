# Proposal

Depends on: land-merge-update

## Why

Stacked and standalone requests often change the same wiki page, so one merge leaves others in conflict. `/jois-git:land` stops on every conflict today and ignores a standalone request altogether, so the user has to ask for each fix.

## What Changes

- `land` also updates a standalone request, meaning one based on the default branch, when it conflicts with the default branch. One without a conflict is left alone.
- When every conflicting file is a docs page, `land` resolves the conflict, runs the project's docs check, pushes without the confirmation word and reports what it kept.
- When a conflicting file is anything else, `land` publishes nothing for that request, shows the conflict with a proposed fix and waits for the word.
- The commit rule's push exception covers a docs conflict resolved this way.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pr-stack-landing`: standalone requests are updated, docs conflicts are resolved, and code conflicts wait for the word.
- `toolkit-coding-standards`: the push exception covers a resolved docs conflict.

## Impact

- `toolkit/commands/jois-git/land.md`
- `toolkit/rules/jois-git-commit-hygiene.md`
- `toolkit/tests/test_land_command.py`, `toolkit/tests/test_land_merge_update.py`, `toolkit/tests/test_commit_rule.py`

Wiki pages:

- modified wiki/contributing/toolkit/Command-Details.md
- modified wiki/user-guide/toolkit/Rules.md
- modified wiki/user-guide/toolkit/Toolkit-Guide.md
- modified wiki/user-guide/toolkit/Task-Recipes.md
