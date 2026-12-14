## MODIFIED Requirements

### Requirement: Warning about wiki edits
Before it overwrites the wiki, the publish workflow SHALL list wiki commits that were not made by the Actions bot since its last publish and raise a warning naming them. It SHALL still publish. It SHALL find its last publish by the bot's author name matched as fixed text, so the brackets in `github-actions[bot]` are not read as a pattern.

#### Scenario: Web edit present
- **WHEN** someone edited a wiki page in the browser after the last publish
- **THEN** the run SHALL show a warning listing that commit and SHALL then overwrite the page

#### Scenario: Web edit before the last publish
- **WHEN** a wiki page was edited in the browser, a later run published over it, and nobody edited the wiki since
- **THEN** the next run SHALL find that publish as its last one and SHALL raise no warning

### Requirement: Routing table owned by the repo
The `CLAUDE.md` routing section SHALL hold, between `jois-init:docs` markers, only its heading and its fixed bullets, one of which asks for one row per topic folder. The routing table SHALL sit directly below the end marker, with no markers of its own. The repo SHALL own the table from its first write, and a re-run SHALL NOT compare it with the template or change its rows. Rows MAY be appended to it by the project, by `/jois-code:archive` and by `/jois-init:contributing`, and `/jois-init:docs` SHALL NOT append, change or remove a row outside its migration. When a `CLAUDE.md` without markers already holds a `## Where the docs are` heading line outside fenced code, the block SHALL take the place of that line, so the file keeps one such heading. A re-run SHALL NOT remove a second heading that an earlier version left outside the markers.

#### Scenario: Fresh routing section
- **WHEN** the command adds the routing section to a `CLAUDE.md` that has none
- **THEN** the heading and bullets SHALL sit between the markers and the starter table, with its one Home row, SHALL sit directly below the end marker

#### Scenario: Existing heading reused
- **WHEN** the command adds the routing section to a `CLAUDE.md` with no markers and no routing table, whose hand-written `## Where the docs are` section holds a paragraph
- **THEN** the block SHALL replace that heading line, the starter table SHALL sit directly below the end marker, the paragraph SHALL follow the table unchanged, and the file SHALL hold one `## Where the docs are` heading

#### Scenario: Existing heading with its own table
- **WHEN** the `CLAUDE.md` has no markers and its `## Where the docs are` section already holds a routing table
- **THEN** the block SHALL replace that heading line, no second table SHALL be added, and the existing table and every other line SHALL stay as they are

#### Scenario: Rows added by the project
- **WHEN** the project has added rows to a routing table that sits outside the markers and the command runs again
- **THEN** the table SHALL be unchanged and the command SHALL NOT ask about it

#### Scenario: Row added by the contributor command
- **WHEN** `/jois-init:contributing` appended a row for `wiki/contributing/` and `/jois-init:docs` runs again
- **THEN** the row SHALL be unchanged and the command SHALL NOT ask about it
