# Spec Delta

## MODIFIED Requirements

### Requirement: Design links name the scope's canvas
Every link in a `Design` line SHALL be built as `<Canvas>#artboard-<stem>` from the `Canvas` cell and one artboard stem of a row of the story index for a criterion the task satisfies. The `Canvas` cell is a canvas name, or a full link on a row written before canvas names. The writer SHALL refuse any other link, and SHALL NOT need `designs.json` to check a link.

#### Scenario: Link to another canvas
- **WHEN** a `Design` line names an artboard of a canvas that is not the `Canvas` of the criterion's row
- **THEN** the check fails and names the task and the link

#### Scenario: Link to an artboard of another criterion
- **WHEN** a `Design` line names an artboard that the index gives only for a criterion the task does not satisfy
- **THEN** the check fails and names the task and the link

#### Scenario: Story migrated from another backlog
- **WHEN** a migrated story's row carries a canvas that this backlog's `designs.json` does not list
- **THEN** a `Design` line built from that row's canvas and stem passes

#### Scenario: Link built from a canvas name
- **WHEN** a criterion's row has `Canvas` `habits-pages` and artboard `streaks-list-default-desktop`
- **THEN** the task's `Design` line names `habits-pages#artboard-streaks-list-default-desktop`, and `tasks.md` holds no claude.ai link

#### Scenario: Row with an old full link
- **WHEN** a criterion's row still holds a full claude.ai link in `Canvas`
- **THEN** a `Design` line built from that link and a stem passes

#### Scenario: Interaction artboard link
- **WHEN** a criterion's row lists the stem `signup-name-taken-interaction`
- **THEN** a `Design` line naming `<Canvas>#artboard-signup-name-taken-interaction` passes
