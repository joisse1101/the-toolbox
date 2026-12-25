# Proposal

Depends on: narrow-design-export-check

## Why

When a bundled screen misses something only claude.ai can serve, `/jois-git:write-issue` has one way forward: the user exports the canvas by hand and gives the zip. The design of that stop (archived change `fix-design-export-in-write-issue`) says the user can tell the command to go on, but the command never got that step. `jois-story-plan` keeps such a file and reports it, so the same canvas works there and blocks here.

## What Changes

- On a leftover, the command names each file and what it misses, then offers two choices: continue with the files as they are, or give the path of a canvas export zip.
- The same choice is offered when a file of the given zip still holds a leftover.
- When the user continues, the issue's design block says which files are incomplete and what is missing, and the matching acceptance criterion leaves that part out.
- A secret found in a file still blocks the draft, whatever the user chose.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `toolkit-write-issue`: a leftover asks for a choice instead of only a zip, and an issue with incomplete files says so.

## Impact

- `toolkit/commands/jois-git/write-issue.md` and `toolkit/tests/test_write_issue_command.py`.
- No change to `bundle-artboard.mjs` or to `jois-story-plan`.
- The installed copy under `~/.claude` changes only when the user reinstalls it.

Wiki pages:

- modified wiki/contributing/toolkit/Command-Details.md
