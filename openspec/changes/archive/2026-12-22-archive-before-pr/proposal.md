# Proposal

## Why

`/jois-code:run` archives before it opens a PR, but a user who runs the stages by hand can start `/jois-git:write-pr` or `/jois-git:update-pr` with the archive step still pending. Nothing checks this, so the PR can merge without the wiki pages, specs or slice record that archive writes.

## What Changes

- `write-pr` and `update-pr` look for built work on the branch that is not archived: an OpenSpec change or a story slice.
- When they find some, they ask once: archive first, or go on without archiving. They never refuse the PR.
- "Archive first" starts the matching archive stage, then the PR command starts over so the archive commit is in the PR.
- Unticked tasks give a warning line and no question, because a partial or plan-only PR is legitimate.
- A branch with nothing to archive behaves as before.

Out of scope: `/jois-code:run`, both archive stages, `/jois-git:land` and the cleanup mode of `/jois-code:archive`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `toolkit-skills`: the PR creation and PR update commands gain a check for unarchived work, and offer to archive it first.

## Impact

- `toolkit/commands/jois-git/write-pr.md` and `update-pr.md`: a new shared section, one step each, two more pre-approved tools and a version bump.
- `toolkit/tests/test_pr_commands.py`: tests for the new section and steps.
- The globally installed copies change only when the user reinstalls with `Install-Toolkit.ps1 -Command jois-git -Force`.

Wiki pages:

- modified `wiki/contributing/toolkit/Command-Details.md`
- modified `wiki/user-guide/toolkit/Task-Recipes.md`
- modified `wiki/user-guide/Story-To-Code.md`
