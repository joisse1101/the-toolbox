## ADDED Requirements

### Requirement: A move suggestion migrates its story
Applying a review row with `Action` = `move` (see `backlog-review-suggestions`) SHALL migrate that one story to the backlog the row names, through the same migration as the Migrate button: the same placement, renumbering, link following, confirmation, move of review suggestions and design rows, and the same "never loses a story" guarantees. The dialog SHALL open with the row's target already chosen, and the user SHALL confirm it as for Migrate. The move row itself SHALL be marked `applied` in the open backlog's review file and SHALL NOT move with the story. When the target backlog no longer exists the row SHALL be stale and no dialog SHALL open.

#### Scenario: Same result as Migrate
- **WHEN** the user applies a `move` row for `B1-BIL-0003` to `payments` and confirms
- **THEN** the backlogs, review files and design indexes end exactly as if the user had ticked `B1-BIL-0003` and migrated it to `payments`

#### Scenario: Target chosen in the dialog
- **WHEN** the user presses Apply on the move row
- **THEN** the migration dialog opens with `payments` chosen, and Cancel changes nothing and leaves the row open

#### Scenario: Move row stays behind
- **WHEN** the move is applied and the story had another open suggestion
- **THEN** the other suggestion moves to the review file of `payments`, and the move row stays in the review file of `core` as `applied`
