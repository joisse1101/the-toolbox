# Spec Delta

## ADDED Requirements

### Requirement: Plan draws stored data to the data-model rules
When the slice adds or changes stored data, plan SHALL load `jois-data-model-principles` with the Skill tool before the design checkpoint, draw the class diagram's stored entities and the tasks that create or change tables to its rules, and ask at the checkpoint which kind of store each new table belongs to when the stories do not say.

#### Scenario: Slice adds a table
- **WHEN** a slice's stories need a new stored entity
- **THEN** plan SHALL load the skill before the design checkpoint and the drafted tasks SHALL name the table's foreign keys, their `ON DELETE` behaviour and their indexes

#### Scenario: Slice stores nothing
- **WHEN** a slice adds or changes no stored data
- **THEN** plan SHALL NOT load the skill

#### Scenario: Skill not installed
- **WHEN** the Skill tool cannot load `jois-data-model-principles`
- **THEN** plan SHALL say so once, name `Install-Toolkit.ps1 -Skill jois-data-model-principles`, and go on without the rules
