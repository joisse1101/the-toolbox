# Spec Delta

## MODIFIED Requirements

### Requirement: Status tooltip
A Status cell that is not blank SHALL have a tooltip that says what the status means and names the next step: design with `jois-story-design` or tick "No design needed" when it has no screens for Not started, `jois-story-design` for Design in progress, `jois-story-plan` for Design complete and No design needed, `/jois-code:apply` for Planned, and nothing left to do for Built. It SHALL show on hover and on keyboard focus, and SHALL stay inside the window.

#### Scenario: Story without a design
- **WHEN** the user hovers a Not started cell
- **THEN** the tooltip names `jois-story-design` and the "No design needed" tick, and does not offer `jois-story-plan`

#### Scenario: Story changed after design
- **WHEN** the user hovers a Design in progress cell of a story that was retitled and has one reworded criterion
- **THEN** the tooltip gives the old title, the criterion's old text as removed and its new text as added, and names `jois-story-design`

#### Scenario: Design with gaps
- **WHEN** the user hovers a Design in progress cell of an unchanged story whose failure criterion has no error-state artboard
- **THEN** the tooltip names that criterion and `jois-story-design`

#### Scenario: Changed story that also has gaps
- **WHEN** a story changed after its design and one of its rows has no artboard
- **THEN** the tooltip says what changed and does not list the gaps

#### Scenario: Planned story
- **WHEN** the user moves keyboard focus to a Planned cell
- **THEN** the tooltip says the story is planned and frozen, and names `/jois-code:apply`

#### Scenario: Built story
- **WHEN** the user hovers a Built cell
- **THEN** the tooltip says the slice is archived and there is nothing left to do

#### Scenario: Cell near the bottom of the window
- **WHEN** a tooltip does not fit below its cell
- **THEN** it opens above the cell and is not cut off by the table
