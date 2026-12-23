# Proposal

## Why

`jois-story-plan` saves no design copies in a session without the `Artifact` tool, and current sessions offer only the `mcp__claude-artifacts__*` tools. The user then has to ask Claude to save the copies after the slice is planned, committed and sometimes already in a merge request.

The skill does this on purpose. It assumes the replacement read tool cannot put a file on disk and that the skill cannot write one. The read tool can download files, and a skill's `allowed-tools` line pre-approves tools rather than limiting them.

## What Changes

- Plan saves the design copies with either tool set. With the replacement tools it downloads the boards and the stylesheet as files and copies them into the project.
- When the download is refused or saves no file, plan reads the text and writes the file itself.
- The "Write this slice and freeze its stories?" reply names the artboards that the yes will also copy.
- The end of a plan run lists the copies saved and the artboards with no copy, each with its reason.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `plan-stories-skill`: plan saves copies with the replacement tools, and tells the user which copies it will save, saved and missed.

## Impact

- `toolkit/skills/jois-story-plan/SKILL.md`: the "Save the design copies" and "Check, show, confirm" sections, `allowed-tools` and `version`.
- `toolkit/tests/story/plan-skill.test.mjs`: the asserts that pin "saves no copy" and the tool list.
- The installed copy under `~/.claude` changes only when the user reinstalls the skill.

Wiki pages:

- modified wiki/user-guide/viewer/Story-Skills.md
