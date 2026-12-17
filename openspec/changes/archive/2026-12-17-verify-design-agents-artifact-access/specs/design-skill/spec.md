# Spec Delta

## MODIFIED Requirements

### Requirement: The skill runs the shared design loop
The skill SHALL run the shared design loop with a brief built from the request, the design system and the pages canvas, and SHALL end with the loop's change list. A full run needs the Artifact tool or the `mcp__claude-artifacts__*` tools that replace it; with neither the skill SHALL say so and publish nothing.

#### Scenario: Headless session
- **WHEN** the skill runs where neither the Artifact tool nor the `mcp__claude-artifacts__*` tools are available
- **THEN** it says a design run needs an interactive session and publishes nothing
