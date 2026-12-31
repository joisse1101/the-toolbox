# Spec Delta

## ADDED Requirements

### Requirement: A Planned story with design gaps carries a warning
A Planned story whose design rows hold a gap SHALL keep the status Planned and SHALL show a warning beside it, as an icon with a text for screen readers, so that colour is not its only sign. A Built story, a story marked as needing no design and a story with no design rows SHALL show no warning. The warning SHALL NOT change the Status filter or the sort order.

#### Scenario: Frozen with a gap
- **WHEN** a frozen story whose slice is not archived has a criterion with no artboard
- **THEN** its Status cell reads "Planned" with the warning

#### Scenario: Built story with a gap
- **WHEN** the slice of that story is archived
- **THEN** its Status cell reads "Built" with no warning

#### Scenario: Frozen story with no rows
- **WHEN** a frozen story has no row in the design index
- **THEN** its Status cell reads "Planned" with no warning

#### Scenario: Filter by Planned
- **WHEN** the user ticks only Planned in the Status filter
- **THEN** Planned stories with and without the warning are shown

#### Scenario: Design index cannot be read
- **WHEN** `design-index.csv` cannot be read
- **THEN** a Planned story shows no warning, beside the message that names the file

### Requirement: The warning's tooltip lists the gaps
The tooltip of a Planned story with the warning SHALL list the criteria without an artboard and the failure criteria without an error-state artboard, as the Design in progress tooltip does. Its next step SHALL name `jois-story-design` to fill the gaps before `/jois-code:apply`.

#### Scenario: Hover on the warning
- **WHEN** the user hovers a Planned cell with the warning
- **THEN** the tooltip says the story is planned and frozen, lists the criteria with a gap, and names `jois-story-design` and `/jois-code:apply`
