# Spec Delta

## ADDED Requirements

### Requirement: Archive accepts a decision answered before the run
A `TBC` design decision SHALL count as decided, and SHALL NOT make archive refuse the slice, when the slice's `decisions.md` holds the user's answer: a `take-it-away` line whose question starts with the decision's `D id` and that ends with "answered by the user before the run". Archive SHALL write the choice as the decision, with the user as its source.

#### Scenario: TBC decision answered
- **WHEN** `D2` is `TBC` and `decisions.md` has such a line for `D2`
- **THEN** archive does not refuse the slice for `D2`, and the wiki shows the choice as the decision

#### Scenario: TBC decision not answered
- **WHEN** `D3` is `TBC` and no such line starts with `D3`
- **THEN** archive refuses the slice and names `D3`
