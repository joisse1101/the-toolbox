# Spec Delta

## ADDED Requirements

### Requirement: Archive pre-approves edits to the root CLAUDE.md only
The command header of archive SHALL pre-approve `Edit` for the root `CLAUDE.md` in a form that Claude Code matches against the root file only, and SHALL NOT pre-approve `Write` for any `CLAUDE.md`. A `CLAUDE.md` in a folder below the root SHALL therefore still ask the user before it changes.

#### Scenario: Root file edit is pre-approved
- **WHEN** archive appends a routing row to the root `CLAUDE.md` with `Edit`
- **THEN** Claude Code runs the edit without asking the user

#### Scenario: Nested file edit is not pre-approved
- **WHEN** a session running archive tries to edit a `CLAUDE.md` in a folder below the root
- **THEN** Claude Code asks the user, or refuses in a headless session, and the file is unchanged

#### Scenario: Write is not pre-approved
- **WHEN** a session running archive tries to overwrite `CLAUDE.md` with `Write`
- **THEN** Claude Code asks the user, because only `Edit` is pre-approved for it

#### Scenario: A test pins the form
- **WHEN** the toolkit's tests run
- **THEN** a test fails if the header names `Edit(CLAUDE.md)` or `Edit(./CLAUDE.md)`, because those forms also match nested files
