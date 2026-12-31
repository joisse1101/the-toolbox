# Spec Delta

## ADDED Requirements

### Requirement: Plan stops on an unfinished design
Once the scope is settled, plan SHALL check with the freeze writer's check run whether the design of each story in scope is finished. When a story is refused for its design, plan SHALL stop before it asks for a canvas export, reads the sources or drafts, and SHALL write no slice and freeze nothing. This holds for every mode, and for a scope with no design at all.

#### Scenario: One story has a gap
- **WHEN** one of three stories in scope has a criterion with no artboard
- **THEN** plan names the story and the criterion, dispatches no agent and writes nothing

#### Scenario: Scope with no design
- **WHEN** the scope has a sign-in screen and its stories have no design rows and no mark
- **THEN** plan stops, names the stories and names `jois-story-design`

#### Scenario: Every story marked or designed
- **WHEN** every story in scope has a finished design or is marked as needing no design
- **THEN** plan goes on

#### Scenario: Story with an open clarification
- **WHEN** a story in scope has an open clarification and no design, and the other stories have finished designs
- **THEN** plan leaves that story out as not ready and goes on with the others

### Requirement: The stop names every gap and its fix
The reply that stops plan for an unfinished design SHALL name every such story by Title with each gap, and SHALL name the fix: a full design run for a missing design or screen, update-index mode for reworded criteria or a criterion with nothing to draw, or the "No design needed" box of the portal's Editor for a story with nothing to draw. It SHALL say that plan is run again afterwards.

#### Scenario: Gaps in two stories
- **WHEN** one story has no design and another has a failure criterion with no error-state artboard
- **THEN** one reply names both stories, the criterion and the fixes, and ends with the `jois-story-design` command for the scope

### Requirement: The design is checked again before the yes
Plan SHALL run the freeze writer's check run again just before it asks the yes/no. When a story is now refused for its design, plan SHALL stop as it does at the start and SHALL NOT ask the question.

#### Scenario: Story edited during the run
- **WHEN** a criterion was reworded in the portal after plan started
- **THEN** plan names the story and asks no yes/no

### Requirement: A gap of a frozen story is a warning
A design gap of a story that is already frozen SHALL NOT stop plan. Plan SHALL name the story and its gaps once, and say that a design run can draw the missing screens. A stale design SHALL still stop plan as "Plan stops on a stale design" says.

#### Scenario: Redraw of a slice with a frozen story
- **WHEN** a slice is redrawn and one of its frozen stories has a criterion with no artboard
- **THEN** plan names the gap as a warning and goes on

## REMOVED Requirements

### Requirement: Plan mentions a missing design once
**Reason**: A story could be frozen with no design, or with a design that has gaps.
**Migration**: Design the stories with `jois-story-design`, or tick "No design needed" in the portal's Editor for each story with nothing to draw, then run plan again.
