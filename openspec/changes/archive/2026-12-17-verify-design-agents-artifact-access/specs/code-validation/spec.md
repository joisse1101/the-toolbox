# Spec Delta

## MODIFIED Requirements

### Requirement: A user-interface claim is judged against its artboards
The `code-validator` agent SHALL have the `Artifact` tool, which in a session with the `mcp__claude-artifacts__*` tools instead is `mcp__claude-artifacts__read_file`. For a user-interface claim with artboards, it SHALL read each artboard's copy with `Read` when the claim gives one, and SHALL open its link only when the claim gives no copy. It SHALL compare the page it drives with the artboard's layout, copy and states. A difference that the claim's criterion covers SHALL make the claim `not met`, with the artboard's copy path or link and what differs as evidence.

#### Scenario: Error message differs
- **WHEN** the artboard shows "That name is taken" and the page shows "Error"
- **THEN** the claim is `not met`, with the artboard's copy path or link and both texts as evidence

#### Scenario: Copy read, canvas not opened
- **WHEN** a claim gives a copy for each of its artboards
- **THEN** the agent reads the copies and opens no link, also in a session with neither the `Artifact` tool nor `mcp__claude-artifacts__read_file`

#### Scenario: Mobile artboard
- **WHEN** a claim names a mobile artboard
- **THEN** the agent drives the page at the mobile artboard's width and compares it with that artboard

#### Scenario: Artboard cannot be opened
- **WHEN** a copy cannot be read, or an artboard link with no copy fails to open
- **THEN** the claim is `could not test`, with the copy path or link and the error as evidence
