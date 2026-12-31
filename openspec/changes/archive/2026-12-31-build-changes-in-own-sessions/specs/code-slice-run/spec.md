# Spec Delta

## MODIFIED Requirements

### Requirement: Changes word is not a slice
An argument of `/jois-code:run` that starts with the word `changes` SHALL NOT be read as a slice. The run SHALL name `/jois-code:take-it-away changes` with the same names, and SHALL start nothing.

#### Scenario: Changes word hands over
- **WHEN** the user runs `/jois-code:run changes add-a add-b`
- **THEN** the run looks for no slice, prints `/jois-code:take-it-away changes add-a add-b` and starts nothing
