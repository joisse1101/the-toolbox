# Proposal

Depends on: none

## Why

`/jois-git:write-issue` and `jois-story-plan` fetch a stylesheet or image of a canvas only when it is not saved yet. Both save into a folder that outlives the run, so a later run can export the old copy of a file that has changed on the canvas, with no warning. The same leftover files break the manual path of `write-issue`: a given export zip is unpacked beside the files of the first try, and the scan then fails on those files even when the zip is clean.

## What Changes

- Each `write-issue` run exports into a new folder. When the folder of its name exists, the name gets a number. Files of an earlier run are never bundled, scanned or zipped.
- A canvas export zip that the user gives is unpacked into a new folder of its own, so only its files are scanned and zipped.
- The bundle script takes an optional folder to look for canvas files in, in place of the folder of each board.
- `jois-story-plan` makes a new folder for the canvas files of each canvas each time it saves design copies, so it fetches them again. The boards the slice was planned from are still not downloaded again.
- Nothing is deleted: the older folders stay in the git-ignored `.scratch/`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `toolkit-write-issue`: each export, and each given zip, starts in a new folder.
- `plan-stories-skill`: the bundle script can look for canvas files in a named folder, and plan fetches them again each time it saves copies.

## Impact

- `toolkit/skills/jois-story-plan/bundle-artboard.mjs` and `SKILL.md`, with `toolkit/tests/story/bundle-artboard.test.mjs` and `plan-skill.test.mjs`.
- `toolkit/commands/jois-git/write-issue.md` (its allowed tools too) and `toolkit/tests/test_write_issue_command.py`.
- The installed copies under `~/.claude` change only when the user reinstalls them.

Wiki pages:

- modified wiki/contributing/toolkit/Command-Details.md
- modified wiki/user-guide/viewer/Story-Skills.md
