# Spec Delta

## ADDED Requirements

### Requirement: The Depends on line is checked before writing
When a slice's document has a `Depends on:` line, the write script SHALL refuse it when a name is not a slice of the data folder, when it names the slice itself or when the lines form a cycle. It SHALL accept `none`. A document without the line SHALL still be valid and SHALL NOT make the slice stale.

#### Scenario: Unknown slice
- **WHEN** the line names `acounts` and no such slice exists
- **THEN** nothing is written and the error names `acounts`

#### Scenario: Cycle
- **WHEN** `a` depends on `b` and a new version of `b` says `Depends on: a`
- **THEN** nothing is written and the error names both slices

#### Scenario: Older slice
- **WHEN** a slice written before this rule is read
- **THEN** it is reported as current
