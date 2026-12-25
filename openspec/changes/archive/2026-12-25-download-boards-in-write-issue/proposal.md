# Proposal

Depends on: continue-with-incomplete-export

## Why

In a session without the `Artifact` tool, `/jois-git:write-issue` reads each screen and the whole stylesheet as text and retypes them into files. That is slow, fills the conversation and can change the markup without anyone noticing. `jois-story-plan` was moved to downloading the files in `save-plan-design-copies`, which left `write-issue` out.

## What Changes

- With the replacement tools, `write-issue` downloads the screens, `canvas.json` and the stylesheet as files and copies them into `.scratch/<name>-design/raw/`.
- Reading the text and writing it with `Write` stays as the fallback, for a download that is refused or saves no file.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `toolkit-write-issue`: files are downloaded first and written from text only as a fallback.

## Impact

- `toolkit/commands/jois-git/write-issue.md` (its export steps and `allowed-tools`) and `toolkit/tests/test_write_issue_command.py`.
- No change to the bundle script or to `jois-story-plan`.
- The installed copy under `~/.claude` changes only when the user reinstalls it.

Wiki pages:

- modified wiki/contributing/toolkit/Command-Details.md
