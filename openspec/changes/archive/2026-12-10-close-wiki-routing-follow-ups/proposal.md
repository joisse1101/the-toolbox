# Proposal

## Why

Applying the wiki routing change (issue #172, change 2, PR #175) turned up four loose ends that its plan did not cover, and each was worked around for a test and left open. Issue #176 records them. They are small, independent and cheap to close together, and leaving them means the story-to-code sample cannot be archived as built, one archive permission matches more than intended, `npm test` litters `.scratch/`, and two projects that migrated their routing table still fail the docs checker.

## What Changes

- The mock repo that `build-mock-repo.ps1` builds at the `validated` stage becomes archivable without a hand fix. After the saved patch applies, the script points the recorded `Tested commit` and `Reviewed commit` at the rebuilt `HEAD` and adds the missing `wiki/_Sidebar.md` link, so `scripts/check_docs.py` passes and archive's currency check accepts the slice. The saved stages and `built.patch` stay as recorded, and nothing is re-recorded.
- `/jois-code:archive` pre-approves `Edit(/CLAUDE.md)` instead of `Edit(CLAUDE.md)`. A live test showed that the bare name and `./CLAUDE.md` also match a nested `CLAUDE.md`, while `/CLAUDE.md` in a command header matches the root file only. `toolkit/tests/test_archive_command.py` pins the new list, and the wiki records the matching rule.
- The viewer's tests stop leaving folders under `.scratch/`. `project-config-projects.test.ts` removes its parent folder as well as its children, and the two server tests that create `server-create-backlog-*` and `server-static-test-*` folders register their cleanup before anything can throw and remove with `force`.
- Two reference projects outside this repo get the routing rows the new checker asks for, written as uncommitted changes for the user to review. The opsx reference project gets an `Ideas` row and user-guide links next to its matching contributor rows. The GitHub story-to-code project gets a hand migration of its routing table out of the managed block, plus a `hosting` row.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `story-to-code-sample`: a mock repo built at any stage passes the project's own docs check and the archive command's currency check without a hand fix.
- `code-archive`: the root `CLAUDE.md` is the only `CLAUDE.md` that archive's header pre-approves for editing.

## Impact

- `toolkit/sample/story-to-code/build-mock-repo.ps1`, its README and the sample's tests (`toolkit/tests/story/sample-stages.test.mjs` and any test that pins the build script).
- `toolkit/commands/jois-code/archive.md` (header and version), `toolkit/tests/test_archive_command.py`, and the wiki page that describes archive's permissions.
- `viewer/test/backend/project-config-projects.test.ts`, `server-create-backlog.test.ts` and `server-static.test.ts`. The viewer tests have no spec, so no requirement changes there.
- Files in two projects outside this repo. They are not tracked here and are not committed by this change, and their names and paths stay out of every tracked file.
- Out of scope: the eight changes of #172 and change 3 (host-aware init).
