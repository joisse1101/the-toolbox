# Spec Delta

## MODIFIED Requirements

### Requirement: Run confirms the order once
After the checks, the run SHALL show the run order, the branch and starting point of each change, and each pair of changes without a dependency between them that hold delta specs for the same capability. It SHALL ask one yes-or-no question and SHALL create no branch until the user says yes, and SHALL NOT ask about the order again in that run. With `--approved` as the first word after `changes`, it SHALL show the same facts, ask nothing and go on. `--approved` is not a change name.

#### Scenario: User says no
- **WHEN** the user answers no to the order
- **THEN** the run creates no branch and changes nothing

#### Scenario: Two changes touch one spec
- **WHEN** `add-a` and `add-b` are independent and both hold a delta spec for `login`
- **THEN** the question names the pair and `login` as a likely merge conflict

#### Scenario: Approved start
- **WHEN** the run is started with `changes --approved add-a add-b`
- **THEN** it prints the order and the branches and starts `add-a` without a question
