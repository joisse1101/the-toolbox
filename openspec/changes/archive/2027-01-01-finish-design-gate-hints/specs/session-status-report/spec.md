# Spec Delta

## MODIFIED Requirements

### Requirement: Planning shows what is planned and what is next
The planning table SHALL show one row per Feature: planned when all its stories are frozen, partly planned with the counts when some are, and not planned otherwise. The first Feature in backlog order that is not fully planned and whose open stories all have a finished design or need none SHALL be next. A design is finished when it matches the story and has no gap, the same rule as for freezing a story. The row SHALL say how many of its open stories have a finished design or need none.

#### Scenario: Some stories are planned
- **WHEN** 2 of the 5 stories of a Feature are frozen
- **THEN** its row says partly planned, 2 of 5 stories

#### Scenario: No Feature is designed
- **WHEN** every Feature that is not fully planned has an open story without a finished design
- **THEN** no Feature is next, and the rows say how many stories have a finished design

#### Scenario: Design with gaps
- **WHEN** an open story has one criterion with an artboard and one without
- **THEN** the story does not count as designed, and its Feature is not next

#### Scenario: Story changed after its design
- **WHEN** a criterion of an open story was reworded after the story was designed
- **THEN** the story does not count as designed

#### Scenario: The user agreed another order
- **WHEN** the conversation holds an agreed order that differs from the backlog order
- **THEN** the report shows that order's first open Feature as next
