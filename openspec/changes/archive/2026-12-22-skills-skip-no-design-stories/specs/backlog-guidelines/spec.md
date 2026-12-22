# Spec Delta

## ADDED Requirements

### Requirement: The guidelines describe the No design mark
The shared guidelines SHALL describe the `No design` column (`Yes` or empty), say that the design skills skip a marked story and ignore its rows, that the user unticks the box in the portal to design it, and that plan plans it with no `Design` line. They SHALL say that the mark does not block the freeze.

#### Scenario: Skill reads the guidelines
- **WHEN** a story skill loads its copy of `story-changes.md`
- **THEN** it finds the rule for a marked story next to the rule for a story that is not ready
