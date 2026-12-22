# Spec Delta

## ADDED Requirements

### Requirement: Plan plans a story marked as needing no design without a Design line
Plan SHALL plan a story marked as needing no design as it plans any story, and SHALL give its tasks no `Design` line. The plan writer SHALL NOT require rows for such a story, SHALL NOT refuse stale rows it holds, and SHALL ignore its rows when it checks the `Design` lines of the other stories. A marked story SHALL NOT make the design checker's report stale.

#### Scenario: Marked story in a designed Feature
- **WHEN** a Feature with a design holds a marked story with no rows and plan writes the slice
- **THEN** the writer accepts the slice and the marked story's tasks have no `Design` line

#### Scenario: Marked story with stale rows
- **WHEN** a marked story has rows whose criteria no longer match it
- **THEN** the writer does not refuse the slice for them

#### Scenario: Design line on a marked story's task
- **WHEN** the slice's scope has a design and a task of a marked story has a `Design` line
- **THEN** the writer refuses it as a link that is not an artboard of a criterion the task satisfies

#### Scenario: Unmarked story still needs rows
- **WHEN** an unmarked story of a designed scope has no rows
- **THEN** the writer still refuses the slice and names the story
