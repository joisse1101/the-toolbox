# Spec Delta

## ADDED Requirements

### Requirement: Verify reports a design artboard with no copy
Verify SHALL report, as a warning, each artboard that a `Design` line of the slice names and that has no copy in the slice's `designs/` folder, using what the plan skill's slice read script prints. The finding SHALL say that apply and validate will open the live canvas for that artboard, and SHALL name plan, or `jois-story-design` for a canvas unresolved on this machine, as the fix.

#### Scenario: One copy missing
- **WHEN** a slice's tasks name three artboards and `designs/` holds copies of two
- **THEN** verify reports one warning that names the missing stem and the task that cites it

#### Scenario: All copies present
- **WHEN** every artboard a `Design` line names has its copy
- **THEN** verify reports no design-copy finding

#### Scenario: Slice with no design
- **WHEN** the slice's tasks have no `Design` line
- **THEN** verify reports no design-copy finding, whether or not a `designs/` folder exists
