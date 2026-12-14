# Spec Delta

## MODIFIED Requirements

### Requirement: Run checks the Artifact tool before a designed slice
When a task of the slice has a `Design:` line naming an artboard that the slice read script reports `no copy` for, the run SHALL check that the session has the Artifact tool before the first stage. Without it, the run SHALL stop before any stage, name the artboards with no copy, and say that apply and validate need the tool to open them, so the run needs an interactive session or a fresh run of plan to save the copies.

#### Scenario: Headless session
- **WHEN** the run starts in a session without the Artifact tool on a slice with a `Design:` artboard that has no copy
- **THEN** it runs no stage, names that artboard and says why

#### Scenario: Every artboard has a copy
- **WHEN** the run starts in a session without the Artifact tool and every `Design:` artboard of the slice has a copy
- **THEN** the run does not require the Artifact tool and starts its first stage

#### Scenario: Backend-only slice
- **WHEN** no task of the slice has a `Design:` line
- **THEN** the run does not require the Artifact tool
