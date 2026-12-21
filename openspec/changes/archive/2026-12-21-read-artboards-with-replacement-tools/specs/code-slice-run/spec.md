# Spec Delta

## MODIFIED Requirements

### Requirement: Run checks the Artifact tool before a designed slice
When a task of the slice has a `Design:` line naming an artboard that the slice read script reports `no copy` for, the run SHALL check that the session can open a canvas link, with the `Artifact` tool or with `mcp__claude-artifacts__read_file`, before the first stage. Without either, the run SHALL stop before any stage, name the artboards with no copy, and say that apply and validate need a tool to open them, so the run needs an interactive session or a fresh run of plan to save the copies.

#### Scenario: Headless session
- **WHEN** the run starts in a session with neither the `Artifact` tool nor `mcp__claude-artifacts__read_file` on a slice with a `Design:` artboard that has no copy
- **THEN** it runs no stage, names that artboard and says why

#### Scenario: Replacement tools only
- **WHEN** the run starts in a session that has `mcp__claude-artifacts__read_file` and no `Artifact` tool, on a slice with a `Design:` artboard that has no copy
- **THEN** the run does not stop for a missing tool and starts its first stage

#### Scenario: Every artboard has a copy
- **WHEN** the run starts in a session with neither tool and every `Design:` artboard of the slice has a copy
- **THEN** the run does not require either tool and starts its first stage

#### Scenario: Backend-only slice
- **WHEN** no task of the slice has a `Design:` line
- **THEN** the run does not require either tool
