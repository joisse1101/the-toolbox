# Spec Delta

## ADDED Requirements

### Requirement: Saved slices follow the data model format
Every saved stage that holds a slice SHALL carry a `## Data model` section in that slice. A section added after recording SHALL be an edit to the saved files that calls no model. The section SHALL say `None` and name browser local storage as the reason, because the sample app keeps its data there.

#### Scenario: Staleness check after the format change
- **WHEN** the staleness check runs on the saved stages after this change
- **THEN** no stage's slice is reported stale for the `format` reason

#### Scenario: No recording needed
- **WHEN** the format change lands
- **THEN** the saved stages pass without a new recording, because only the `## Data model` section was added
