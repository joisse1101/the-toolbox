# Spec Delta

## ADDED Requirements

### Requirement: Each new page is listed in Home and the sidebar
For each wiki page it creates, archive SHALL add one link to `wiki/Home.md` and one to `wiki/_Sidebar.md`. Each link SHALL go after the last link to a page in the same folder, in the form of that sibling. A page in a folder neither file links yet SHALL start a new group at the end of the file's list. Neither file SHALL get a `## Sources` row.

#### Scenario: Page added to an existing folder
- **WHEN** archive creates `wiki/habits/reference.md` and the sidebar already links `habits/overview.md` and `habits/design.md`
- **THEN** the sidebar SHALL link `habits/reference.md` once, directly after the `habits/design.md` line, at the same indent

#### Scenario: Home entry copies the sibling form
- **WHEN** the siblings in `wiki/Home.md` read `- [Title](page.md): purpose`
- **THEN** the new Home entry SHALL use the same form, with a one-line purpose

#### Scenario: Page in a new folder
- **WHEN** archive creates `wiki/payments/overview.md` and no page under `wiki/payments/` is linked yet
- **THEN** Home and the sidebar SHALL each end their list with a new group that links the page

#### Scenario: Existing page needs no entry
- **WHEN** archive only edits pages that already exist
- **THEN** it SHALL NOT change `wiki/Home.md` or `wiki/_Sidebar.md` for navigation

### Requirement: Each new folder gets a routing row
For each wiki folder it creates directly under `wiki/`, archive SHALL append one row to the routing table of the root `CLAUDE.md`, after its last row and in its column style. The row SHALL name the area of code and link the folder's first page. When the slice adds a user guide page, the row SHALL also link that page in the same cell. Archive SHALL find the table by its links, as the scenarios below say.

#### Scenario: Table found by a folder link
- **WHEN** the root `CLAUDE.md` holds a table with a row that links a page under a `wiki/` folder, under any header
- **THEN** archive SHALL append the row to the first such table

#### Scenario: Only the starter table
- **WHEN** no table links a page under a `wiki/` folder and one table links `wiki/Home.md`
- **THEN** archive SHALL append the row to that table

#### Scenario: No table
- **WHEN** the root `CLAUDE.md` holds no table that links into `wiki/`
- **THEN** archive SHALL add a starter table with the Home row and the new row at the end of the file

#### Scenario: No root CLAUDE.md
- **WHEN** the project has no root `CLAUDE.md`
- **THEN** archive SHALL write no routing row, SHALL NOT create the file, and SHALL say so in its last report

#### Scenario: User guide page linked beside
- **WHEN** a new folder holds `overview.md` and the slice also adds `wiki/User-Guide/Payments.md`
- **THEN** the routing row's link cell SHALL link both pages

#### Scenario: Table still inside init's markers
- **WHEN** the only table that links into `wiki/` sits between `jois-init:docs` markers
- **THEN** archive SHALL append the row to that table

### Requirement: Navigation edits follow the approval mode
Started by the user, archive SHALL include each Home, sidebar and routing edit in the page map and show its diff before writing it. In run mode it SHALL write them without asking and append one bullet per edit to `decisions.md`.

#### Scenario: Diff shown when started by the user
- **WHEN** a user-started archive adds a routing row
- **THEN** the `CLAUDE.md` diff SHALL be shown and written only after approval

#### Scenario: Logged in run mode
- **WHEN** archive in run mode adds a sidebar link and a routing row
- **THEN** it SHALL write both without asking and `decisions.md` SHALL hold one bullet for each

## MODIFIED Requirements

### Requirement: Every write is shown first and read back
Started by the user, archive SHALL show every page it creates and every diff of a page it edits before writing, and SHALL NOT overwrite text it did not show in a diff. In run mode it SHALL write without showing, because the PR shows the diffs. In both modes it SHALL write only inside the project's `wiki/` folder, plus the root `CLAUDE.md`, where it SHALL only append a routing row or add the starter table, and SHALL read each written file back to confirm it.

#### Scenario: Diff before write
- **WHEN** a page is edited
- **THEN** the diff is shown and the user approves it before the page changes

#### Scenario: Path outside the wiki
- **WHEN** a mapped target is outside `wiki/`
- **THEN** archive refuses that target and writes nothing there

#### Scenario: Spec-change row for CLAUDE.md refused
- **WHEN** a row of the slice's `## Changes to existing specs` names `../CLAUDE.md`
- **THEN** archive refuses the row, reports it as skipped and writes nothing for it

#### Scenario: CLAUDE.md text kept
- **WHEN** archive adds a routing row to the root `CLAUDE.md`
- **THEN** every other line of the file is unchanged

#### Scenario: Run mode reads back
- **WHEN** archive writes a page in run mode
- **THEN** it reads the page back and stops when it does not hold the drafted text

### Requirement: Archive commits only through the commit rule
Archive SHALL stage by explicit path, and archiving a slice is one concern: the wiki pages, the root `CLAUDE.md` when archive added a routing row to it, and the slice's `ARCHIVED.md` and `source.json` SHALL be staged together for one commit. On a named branch other than `main` or `master`, after the docs check passes, archive SHALL commit them without a confirmation word with the message `docs(wiki): archive <backlog>/<slice>`. On `main`, `master` or a detached HEAD it SHALL stop at the commit rule's confirmation word. It SHALL NOT push, SHALL NOT stage a file the project's `.gitignore` ignores, and SHALL end with one line that counts the pages added, replaced, unchanged and skipped.

#### Scenario: Commits on a feature branch
- **WHEN** the pages are written and checked on branch `feat/streaks`
- **THEN** archive stages the wiki pages, `ARCHIVED.md` and `source.json` by explicit path, commits them once, prints the short hash and message, and pushes nothing

#### Scenario: Routing row in the same commit
- **WHEN** archive added a routing row to the root `CLAUDE.md`
- **THEN** `CLAUDE.md` is staged by explicit path in the same commit as the wiki pages

#### Scenario: Ends at the word
- **WHEN** the pages are written and checked on `main`
- **THEN** archive stages the same paths, prints the staged summary and the proposed message, names one confirmation word and ends its turn

#### Scenario: Slice record ignored by git
- **WHEN** the project's `.gitignore` ignores `ARCHIVED.md`
- **THEN** archive stages only the wiki pages and says the slice record stays local

#### Scenario: Hook rejects the commit
- **WHEN** a pre-commit hook rejects archive's commit
- **THEN** archive stops and reports the rejection, and does not retry or use `--no-verify`
