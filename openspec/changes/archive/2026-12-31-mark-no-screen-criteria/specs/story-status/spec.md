# Spec Delta

## ADDED Requirements

### Requirement: A no-screen criterion is not a design gap
A row of kind `no-screen` SHALL NOT count as missing an artboard or an error-state artboard, in the status and in its tooltip.

#### Scenario: Only the no-screen row has no artboard
- **WHEN** a story has one gap in a `main` row and one `no-screen` row with an empty Artboards cell
- **THEN** the tooltip lists the `main` criterion only

## MODIFIED Requirements

### Requirement: Design statuses come from the design index
A story that is neither frozen nor marked SHALL read Design in progress when its title or criteria differ from its rows in `design-index.csv`, or when a criterion has no artboard or a failure criterion has no error-state artboard. It SHALL read Design complete when its rows match and no artboard is missing. A story marked as needing no design SHALL read No design needed, whatever its rows hold. The viewer SHALL NOT write `design-index.csv`.

#### Scenario: Designed story
- **WHEN** a story's title and criteria match its rows, every row names an artboard and each failure criterion names one whose name holds `error`
- **THEN** its Status cell reads "Design complete"

#### Scenario: Criterion with nothing to draw
- **WHEN** a story's rows match, one row is of kind `no-screen` with an empty Artboards cell and every other row names its artboards
- **THEN** its Status cell reads "Design complete"

#### Scenario: Criterion reworded in the Editor
- **WHEN** the user rewords a criterion of a designed story in the Editor tab and switches to the Stories tab
- **THEN** its Status cell reads "Design in progress", before the backlog is saved

#### Scenario: Story retitled after design
- **WHEN** a story's title differs from the title its rows hold
- **THEN** its Status cell reads "Design in progress"

#### Scenario: Criterion without an artboard
- **WHEN** a story's rows match its criteria and one `main` or `failure` row has an empty Artboards cell
- **THEN** its Status cell reads "Design in progress"

#### Scenario: Failure criterion without an error screen
- **WHEN** a story's rows match and its failure criterion names no artboard whose name holds `error`
- **THEN** its Status cell reads "Design in progress"

#### Scenario: Mark wins over rows
- **WHEN** a marked story that is not frozen has rows that no longer match it
- **THEN** its Status cell reads "No design needed"

#### Scenario: Index left unchanged
- **WHEN** the Stories tab shows the statuses and the user edits a story
- **THEN** `design-index.csv` is not written
