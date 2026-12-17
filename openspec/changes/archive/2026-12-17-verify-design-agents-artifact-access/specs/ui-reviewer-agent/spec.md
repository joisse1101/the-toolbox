# Spec Delta

## MODIFIED Requirements

### Requirement: Artboards read from a saved copy or a link
The agent SHALL read each artboard in the form its brief gives: a saved copy under `.scratch/` or in a slice's `designs/` folder, read with `Read`, or a link, opened with the `Artifact` tool (`action: read`, `path: project/<file>`), saving any read only under `.scratch/artifacts/`, or, in a session that has no tool of that name, opened with `mcp__claude-artifacts__read_file` (the canvas link as `slug`, the same `path`). When the brief gives both, the agent SHALL read the copy. A link that fails to open, or a link in a session with neither tool, SHALL make that artboard `could not check` with the reason, and the agent SHALL NOT guess the design.

#### Scenario: Link fails to open
- **WHEN** the link of an artboard does not open
- **THEN** that artboard SHALL be reported `could not check` with the reason and no verdict SHALL be given from memory

#### Scenario: Saved copy without the Artifact tool
- **WHEN** the brief gives a saved copy and the session has no `Artifact` tool
- **THEN** the agent SHALL read the copy with `Read` and check the artboard as usual

#### Scenario: Copy and link both given
- **WHEN** the brief gives an artboard both a saved copy and a link
- **THEN** the agent SHALL read the copy and SHALL NOT open the link

#### Scenario: Link only, only the replacement tools
- **WHEN** the brief gives only a link and the session has no `Artifact` tool but has `mcp__claude-artifacts__read_file`
- **THEN** the agent SHALL open the link with `mcp__claude-artifacts__read_file` and check the artboard as usual

#### Scenario: Link only, no Artifact tool
- **WHEN** the brief gives only a link and the session has neither the `Artifact` tool nor `mcp__claude-artifacts__read_file`
- **THEN** that artboard SHALL be reported `could not check` with the reason that the tool is missing

#### Scenario: Read saved outside the repo files
- **WHEN** the agent saves an artboard it read
- **THEN** the file SHALL be under `.scratch/artifacts/` and `git status` SHALL show no new tracked file
