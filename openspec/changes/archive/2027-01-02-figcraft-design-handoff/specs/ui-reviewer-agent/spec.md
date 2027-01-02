# Spec Delta

## ADDED Requirements

### Requirement: The packed picture is used for the comparison
When a saved copy has a picture beside it, the agent SHALL compare the built page with that picture at the same width, and SHALL take texts, sizes and component names from the structure file. It SHALL NOT report the positions in the copy's HTML as rules for the code, because that HTML describes a still picture.

#### Scenario: Page built with the project's own components
- **WHEN** the page looks like the picture and its markup differs from the copy's HTML
- **THEN** the agent reports no difference for the markup

#### Scenario: Copy without a picture
- **WHEN** the copy came from a claude.ai export and has no picture
- **THEN** the agent opens the copy in the browser and compares as before
