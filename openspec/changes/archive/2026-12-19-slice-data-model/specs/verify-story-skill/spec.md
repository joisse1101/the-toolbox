# Spec Delta

## MODIFIED Requirements

### Requirement: Verify checks the slice's data model
When the slice adds or changes stored data, verify SHALL load `jois-data-model-principles` with the Skill tool and check the slice's `## Data model` section (the ER diagram and the constraints table) against its checklist, for the lines the plan writer does not already check. Each breach SHALL be a warning that names the section and the table or column, the checklist line and a fix owned by the plan. A breach SHALL NOT be critical.

#### Scenario: Copied column in the slice
- **WHEN** the slice's ER diagram gives `orders` a `customer_email` column next to its `customer_id` foreign key
- **THEN** verify SHALL report a warning that names `## Data model`, the column, the one-source-of-truth line and the fix

#### Scenario: Derived column
- **WHEN** the ER diagram holds a column whose value the slice's rules make always equal to a condition on another column, such as `locked` beside `failed_attempts`
- **THEN** verify SHALL report a warning that names both columns and the no-derived-column line, and leaves the decision to the user

#### Scenario: Skill not installed
- **WHEN** the Skill tool cannot load the skill
- **THEN** verify SHALL report the data-model check as not run, with the reason, and SHALL NOT count it as passed

## ADDED Requirements

### Requirement: Verify names the format reason
When the read script reports the slice stale for the `format` reason, verify's stale-slice finding SHALL name that reason and the missing `## Data model` section, stay critical, and name `jois-story-plan` as the owner of the redraw.

#### Scenario: Format-stale slice
- **WHEN** verify runs on a slice whose document has no `## Data model` heading
- **THEN** the report holds one critical finding that names the `format` reason, the missing section and a redraw with `jois-story-plan`
