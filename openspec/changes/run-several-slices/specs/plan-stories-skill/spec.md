# Spec Delta

## ADDED Requirements

### Requirement: Plan writes the slices that a slice needs
`jois-story-plan` SHALL write a `Depends on:` line in the slice's document that names each slice that must be built first, or `none`. It SHALL work out the names from the slice's preconditions and data model, and show them at the design checkpoint. It SHALL name only direct needs, and a slice of another backlog as `<backlog>/<slice>`.

#### Scenario: Needs an unbuilt slice
- **WHEN** a slice adds a column to a table that the unbuilt slice `accounts` creates
- **THEN** its document says `Depends on: accounts`

#### Scenario: Needs nothing
- **WHEN** a slice needs no other slice
- **THEN** its document says `Depends on: none`

#### Scenario: Slice redrawn
- **WHEN** a slice without the line is redrawn for another reason
- **THEN** the redrawn document has the line
