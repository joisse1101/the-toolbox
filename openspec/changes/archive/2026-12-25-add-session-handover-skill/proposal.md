# Proposal

## Why

Work often stops in one Claude Code session and continues in another. The open session already knows its context, so it can write the handover note itself, without a second Claude run that reads the transcript again. See issue #244.

## What Changes

- Add a skill, `/jois-session-handover [note]`, that only the user can start. The session it is typed in writes one handover file, adds it to the memory index and saves it to the Ledger through the `save_handover` tool.
- Keep the file and say what to do next when the tool is missing or the call fails.
- Add tests of the skill's text.
- Start from the skill and tests attached to the issue, with these corrections:
  - the file header is valid YAML;
  - the skill looks for a `save_handover` tool that is not loaded yet before it says the tool is missing;
  - the skill says that typing it allows the two files outside the project, because the `jois-env-stay-in-repo` rule forbids them otherwise.
- Add the naming domain `session` and the skill to the Toolkit Guide.

Not in this change: the Ledger and its MCP server, the `jois-env-stay-in-repo` rule, the installer, and any install at global scope.

## Capabilities

### New Capabilities

- `session-handover-skill`: how a session writes its own handover note, keeps it to one file, saves it to the Ledger and reports the outcome.

### Modified Capabilities

None.

## Impact

- New files: `toolkit/skills/jois-session-handover/SKILL.md` and `toolkit/tests/test_handover_skill.py`.
- The skill needs an MCP server that offers `save_handover(session_id, file_name, note)`. Without it the note is still kept in its file.
- `Install-Toolkit.ps1` finds skill folders by itself and does not change.

Wiki pages:

- modified wiki/user-guide/toolkit/Toolkit-Guide.md
