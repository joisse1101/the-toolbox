# Spec Delta

## ADDED Requirements

### Requirement: Contributor pages command named in the report
After the one-line report, when `wiki/` holds no `contributing` folder in any letter case, the command SHALL name `/jois-init:contributing` in one line as the way to draft the setup, testing and repository-layout pages. The command SHALL NOT draft those pages itself.

#### Scenario: No contributor folder
- **WHEN** the command finishes in a project whose `wiki/` has no `contributing` folder
- **THEN** the line after the report SHALL name `/jois-init:contributing`

#### Scenario: Contributor folder exists
- **WHEN** `wiki/contributing/` exists
- **THEN** the command SHALL NOT name `/jois-init:contributing`

## MODIFIED Requirements

### Requirement: Routing table owned by the repo
The `CLAUDE.md` routing section SHALL hold, between `jois-init:docs` markers, only its heading and its fixed bullets, one of which asks for one row per topic folder. The routing table SHALL sit directly below the end marker, with no markers of its own. The repo SHALL own the table from its first write, and a re-run SHALL NOT compare it with the template or change its rows. Rows MAY be appended to it by the project, by `/jois-code:archive` and by `/jois-init:contributing`, and `/jois-init:docs` SHALL NOT append, change or remove a row outside its migration.

#### Scenario: Fresh routing section
- **WHEN** the command adds the routing section to a `CLAUDE.md` that has none
- **THEN** the heading and bullets SHALL sit between the markers and the starter table, with its one Home row, SHALL sit directly below the end marker

#### Scenario: Rows added by the project
- **WHEN** the project has added rows to a routing table that sits outside the markers and the command runs again
- **THEN** the table SHALL be unchanged and the command SHALL NOT ask about it

#### Scenario: Row added by the contributor command
- **WHEN** `/jois-init:contributing` appended a row for `wiki/contributing/` and `/jois-init:docs` runs again
- **THEN** the row SHALL be unchanged and the command SHALL NOT ask about it
