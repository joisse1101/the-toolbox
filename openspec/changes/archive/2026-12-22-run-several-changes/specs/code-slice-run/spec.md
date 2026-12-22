## ADDED Requirements

### Requirement: Changes word is not a slice
An argument of `/jois-code:run` that starts with the word `changes` SHALL NOT be read as a slice: the run SHALL follow the `code-multi-change-run` spec.

#### Scenario: Changes word hands over
- **WHEN** the user runs `/jois-code:run changes add-a add-b`
- **THEN** the run looks for no slice and follows the several-changes form
