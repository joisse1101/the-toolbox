# Spec Delta

## MODIFIED Requirements

### Requirement: The reader reads artboards with either tool set
`slice-reader` SHALL read each design board from the pack its dispatch names, with `Read`. For a board with no pack it SHALL read the board with the `Artifact` tool or the `mcp__claude-artifacts__*` read tools, and SHALL keep each file it read under `.scratch/artifacts/`.

#### Scenario: Pack given
- **WHEN** the dispatch names a pack that holds every board of the scope
- **THEN** the reader reads the boards and the record from it, opens no canvas, and names in its report each problem the record holds

#### Scenario: Replacement tools only
- **WHEN** a board has no pack, and the session has the `mcp__claude-artifacts__*` tools and no `Artifact` tool
- **THEN** the reader reads the boards with them and saves each as `.scratch/artifacts/<stem>.dc.html` without the wrapper tag

#### Scenario: The agent has neither tool
- **WHEN** a board has no pack and neither tool set reaches the agent
- **THEN** it lists the boards it needs as unread, so the main session can download them and resume it
