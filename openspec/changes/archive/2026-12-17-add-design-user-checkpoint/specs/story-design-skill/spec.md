## ADDED Requirements

### Requirement: The story skill runs the checkpoint and keeps its index work after review
The `jois-story-design` `SKILL.md` SHALL list the canvas comment tools, under the exact names task 0.1 verified, in `allowed-tools`, and its `description` SHALL say that the loop stops for the user to look and correct before the review rounds. The skill SHALL write the index rows from the designer's latest summary after "go to review" and before round 1's index check, and again after each review round's designer summary. It SHALL write none during checkpoint passes, and the final check and write SHALL stay after the last review round. A checkpoint correction that shows a story problem SHALL go to `jois-story-propose` as a review-round request problem does today. The skill SHALL bump `metadata.version` to 3.1.0 and `metadata.last_updated` to 2026-12-17.

#### Scenario: Correction shows a story problem
- **WHEN** the user's correction at the checkpoint shows that a criterion is wrong
- **THEN** the designer draws nothing for it and the skill offers it to `jois-story-propose`

#### Scenario: Index after review
- **WHEN** the user says "go to review" and the rounds end
- **THEN** the story index is checked and written after the last round, as before

## MODIFIED Requirements

### Requirement: Design reviews its artboards after publishing
After the user checkpoint, the skill SHALL review the artboards through the shared design loop's review rounds. In each round it SHALL also run its index checker, and report as a design problem every criterion with no artboard and every failure criterion with no error-state artboard. The UX reviewer's brief SHALL carry the criteria, so it checks each flow against them.

#### Scenario: Criterion with no artboard
- **WHEN** the review finds a criterion that the index points to no artboard
- **THEN** it reports that criterion as a design problem
