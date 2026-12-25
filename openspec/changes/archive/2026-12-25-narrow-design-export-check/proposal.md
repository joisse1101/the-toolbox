# Proposal

Depends on: none

## Why

After it bundles the screens of a canvas, `bundle-artboard.mjs` scans them for references that would not work outside claude.ai, and exits with code 3 when it finds one. The scan also counts references that do no harm: a menu link to `/settings`, a `mailto:` link, a web font from a public address, and a link whose template value is still unfilled. One of these in one screen stops `/jois-git:write-issue`, and makes `jois-story-plan` flag the copy and leave it out of the commit.

## What Changes

- The bundle script sorts each reference it finds into a **leftover** (the page misses something it needs, or points at claude.ai) or a **note** (harmless, but worth knowing).
- Exit code 3 means at least one leftover. A run with only notes exits 0.
- Notes are printed on their own lines, so both callers can pass them on.
- `/jois-git:write-issue` lists the notes when it shows the draft, because the zip becomes a public attachment. `jois-story-plan` lists them in its reply and commits the copy.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `toolkit-write-issue`: only a leftover stops the export; a note is shown with the draft.
- `plan-stories-skill`: the bundle script tells a leftover from a note, and a copy with only notes is clean.

## Impact

- `toolkit/skills/jois-story-plan/bundle-artboard.mjs` and `toolkit/tests/story/bundle-artboard.test.mjs`.
- `toolkit/commands/jois-git/write-issue.md` and `toolkit/tests/test_write_issue_command.py`.
- `toolkit/skills/jois-story-plan/SKILL.md` and `toolkit/tests/story/plan-skill.test.mjs`.
- The installed copies under `~/.claude` change only when the user reinstalls them.

Wiki pages:

- modified wiki/contributing/toolkit/Command-Details.md
- modified wiki/user-guide/viewer/Story-Skills.md
