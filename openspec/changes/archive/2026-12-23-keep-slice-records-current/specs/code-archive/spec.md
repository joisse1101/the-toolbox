# Spec Delta

## MODIFIED Requirements

### Requirement: Archive refuses a slice that is not ready
Archive SHALL write nothing and name each reason when any of these holds: the slice is stale, missing or ambiguous; a task is not ticked; a design decision is `TBC`; a story in scope has an open clarification question; or the latest full result file is not `Validated: yes` at a current commit (see the scenarios). It SHALL NOT archive a slice that is only planned. A tested or reviewed commit behind the current commit SHALL still count as current when every path changed since it is under `wiki/`, is the slice's own `ARCHIVED.md`, `source.json` or `tasks.md`, or is the root `CLAUDE.md`, because none of these changes the code. A `CLAUDE.md` in a subfolder SHALL count as a change.

#### Scenario: Unticked task
- **WHEN** one task of the slice is not ticked
- **THEN** archive names the task, points to `/jois-code:apply`, and writes nothing

#### Scenario: Code changed after validation
- **WHEN** the tested commit in the result file is not the current commit and a path outside `wiki/`, the slice's own `ARCHIVED.md`, `source.json` and `tasks.md` and the root `CLAUDE.md` changed since it
- **THEN** archive says the validation is out of date, names that path, points to `/jois-code:validate`, and writes nothing

#### Scenario: Only the wiki changed after validation
- **WHEN** the tested commit is an ancestor of the current commit and every path changed since it is under `wiki/`
- **THEN** archive treats the validation as current and goes on

#### Scenario: Rerun after an archive that added a routing row
- **WHEN** the tested commit and the reviewed commit are ancestors of the current commit and the paths changed since them are wiki pages, the slice's `ARCHIVED.md` and `source.json`, and the root `CLAUDE.md`, to which an earlier archive appended a routing row
- **THEN** archive treats the validation and the review as current and goes on

#### Scenario: A subfolder CLAUDE.md changed after validation
- **WHEN** the only path changed since the tested commit is `app/CLAUDE.md`
- **THEN** archive says the validation is out of date, names `app/CLAUDE.md`, and writes nothing

#### Scenario: Only a partial run exists
- **WHEN** the slice folder has `validation.partial.md` and no `validation.md`
- **THEN** archive treats the slice as not validated and writes nothing

#### Scenario: Only the ticks changed after validation
- **WHEN** the only path changed since the tested and reviewed commit is the slice's `tasks.md`
- **THEN** archive treats the validation and the review as current and goes on
