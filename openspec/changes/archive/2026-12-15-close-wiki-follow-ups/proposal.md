# Proposal

## Why

The end-to-end run of the wiki work found two loose ends. A rerun of `/jois-code:archive` on a slice that is already archived committed a change whose only diff was the `Commit` cell of the design page's `## Sources` row, while the same rerun on a second mock repo committed nothing, so the command's "commits only when something changed" promise was neither kept nor applied the same way twice. Separately, `/jois-init:docs` moves a project's own line that sits between the `CLAUDE.md` routing markers to above the begin marker during its migration, but the wiki page that describes the migration does not say so.

## What Changes

- `/jois-code:archive` drafts a rerun's `## Sources` row with the `Date` and `Commit` it already has, and sets the two cells only after step 8a, when the run wrote something.
- A rerun that wrote nothing, refused or skipped nothing, finds `ARCHIVED.md` already naming the current tested and reviewed commits, and has no uncommitted change on its own paths is unchanged: it leaves the row and `ARCHIVED.md` as they are, stages and commits nothing, and ends with `Unchanged: nothing to archive. Pages added 0, replaced 0, unchanged <n>, skipped 0.`
- Step 8's "no page was written" stop applies to a first run only, and "every mapped page was written" becomes "written or already right".
- `archive.md` moves to version 2.9.0, dated 2026-12-15, with tests that pin the new rule.
- `wiki/toolkit/Docs-Setup.md` says, in its migration section, that any other hand-written line between the markers moves to directly above the begin marker and is named in the question, because a re-run overwrites everything between the markers.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `code-archive`: a rerun with nothing to change writes nothing and commits nothing, and the source row's `Date` and `Commit` change only when the run wrote something.
- `toolkit-init-docs`: the routing migration states that another hand-written line between the markers is kept above the begin marker.

## Impact

- `toolkit/commands/jois-code/archive.md` (steps 7 and 8, Resuming, version and date).
- `toolkit/tests/test_archive_command.py` (version pin and new tests).
- `openspec/specs/code-archive/spec.md` and `openspec/specs/toolkit-init-docs/spec.md` through delta specs.
- No change to `toolkit/commands/jois-init/docs.md`, whose step 6 already states the migration rule.

Wiki pages:

- modified wiki/toolkit/Command-Details.md
- modified wiki/toolkit/Docs-Setup.md
