# Spec Delta

## ADDED Requirements

### Requirement: The missing artboards of a frozen story can be drawn
A design run SHALL draw the missing artboards of a frozen story whose title and criteria match its rows, or that has no rows, and SHALL write its index rows. It SHALL change no cell of the story. When the story is already in a slice, the report SHALL say that the slice gets the new `Design` lines only when plan is run on it again.

#### Scenario: Frozen story with a gap
- **WHEN** a design run covers a frozen story that has a criterion with no artboard
- **THEN** the artboard is drawn, the row names it, `user-stories.csv` is unchanged, and the report says to run plan again for the slice

#### Scenario: Gap that needs a story change
- **WHEN** the missing screen shows that the frozen story lacks a criterion
- **THEN** the skill offers a superseding story and draws nothing for the missing criterion
