# Spec Delta

## ADDED Requirements

### Requirement: Verify checks the slice's data model
When the slice adds or changes stored data, verify SHALL load `jois-data-model-principles` with the Skill tool and check the slice's stored entities and table tasks against its checklist. Each breach SHALL be a warning that names the slice section or task id, the checklist line and a fix owned by the plan. A breach SHALL NOT be critical.

#### Scenario: Copied column in the slice
- **WHEN** the slice's class diagram gives `Order` a `customerEmail` attribute next to its link to `Customer`
- **THEN** verify SHALL report a warning that names the diagram, the one-source-of-truth line and the fix

#### Scenario: Skill not installed
- **WHEN** the Skill tool cannot load the skill
- **THEN** verify SHALL report the data-model check as not run, with the reason, and SHALL NOT count it as passed
