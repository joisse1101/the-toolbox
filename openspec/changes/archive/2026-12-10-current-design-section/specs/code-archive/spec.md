# Spec Delta

## ADDED Requirements

### Requirement: Each design page has a current design section
Archive SHALL keep a `## Current design` section on each `design.md` page it writes, and on the design part of a flat topic page. The section SHALL sit outside every slice block: directly under the page title on `design.md`, and directly before the first marked block on a flat topic page (or before `## Sources` when the page has no block). It SHALL start with a one-line comment saying that any change to the design edits this section and that the slice blocks below are history. Its first table SHALL be `| Decision | Why | Source |`, and each row's Source cell SHALL start with a key: `<backlog>/<slice> <D id>` for a slice's decision, with the D id copied verbatim from the slice's `## Design decisions` table.

#### Scenario: New design page
- **WHEN** archive creates `wiki/habits/design.md` for a slice with decisions D1 and D2
- **THEN** the page starts with its title, then `## Current design` with one row keyed `habits/streaks D1` and one keyed `habits/streaks D2`, then the slice's marked block, then `## Sources`

#### Scenario: Flat topic page
- **WHEN** archive writes into the flat page `wiki/Streaks.md`, which has no marked block yet
- **THEN** the `## Current design` section sits directly before the new marked block

### Requirement: Archive only appends to the current design
Archive SHALL append one row to the section's first table for each decision of the slice whose key no Source cell of that table starts with. It SHALL NOT edit or delete an existing row, and SHALL NOT change any other text of the section, on a first run or a rerun. Started by the user it SHALL show the appended rows as a diff before writing them. In run mode it SHALL write them without asking and append one `decisions.md` bullet per appended row. A key the section already holds with other text SHALL be kept as it is and named in the last report.

#### Scenario: Edit survives a rerun
- **WHEN** a refactor changed the row keyed `habits/streaks D1` to a new decision and archive is run again for `habits/streaks`
- **THEN** the row keeps the refactor's text, no second row for that key is added, and the last report names the key as kept

#### Scenario: Superseded row is not re-added
- **WHEN** a row keyed `habits/streaks D2` reads `Superseded by D3 of habits/history` and archive is rerun for `habits/streaks`
- **THEN** the row stays as it is and no new row for `habits/streaks D2` is added

#### Scenario: New decision after a redraw
- **WHEN** the slice was redrawn with a new decision D4 and archive is rerun
- **THEN** archive appends one row keyed `habits/streaks D4` and shows it as a diff first when started by the user

#### Scenario: Prose below the table
- **WHEN** the section holds a paragraph and a diagram below its table
- **THEN** archive appends rows to the table only and leaves the paragraph and the diagram unchanged

### Requirement: A design page without the section is seeded first
When a page archive writes holds slice blocks but no `## Current design` section, archive SHALL add the section before it replaces any block, seeded with one row per decision row of every block on the page, with the text as the block reads now. A row SHALL be keyed `<backlog>/<slice> <D id>` when the slice's `UC-<slice>.md` is present and its decision table has as many rows as the block's, matched by position. Otherwise it SHALL be keyed `<backlog>/<slice> row <n>`, and archive SHALL say so in the last report.

#### Scenario: Decision edited inside a block
- **WHEN** a page's only block, for `mock-backlog/mock-slice`, holds decision D1a edited by a refactor to name framework B while the slice's plan names framework A, and archive is rerun for that slice
- **THEN** archive first adds `## Current design` with D1a naming framework B, then replaces the block from the plan, and the section still names framework B afterwards

#### Scenario: Block of a reduced slice
- **WHEN** the page also holds a block for a slice whose working files were removed by cleanup
- **THEN** that block's decision rows are seeded with `row <n>` keys and the last report says so

### Requirement: A slice's own current-design row is no contradiction
In run mode the stop for wiki text that contradicts the slice SHALL NOT apply to a row of the current design section whose key names the slice being archived. A row keyed for another slice or change that contradicts the slice SHALL still stop run mode as before.

#### Scenario: Rerun after a refactor in run mode
- **WHEN** archive is rerun in run mode for `habits/streaks` and the section's row `habits/streaks D1` differs from the plan
- **THEN** archive does not stop, keeps the row, and logs the kept key in `decisions.md`

#### Scenario: Another slice's row contradicts
- **WHEN** archive in run mode finds that the row keyed `habits/history D2` contradicts the slice and no spec-change row covers it
- **THEN** archive stops and asks the user, as for any other contradicting text

## MODIFIED Requirements

### Requirement: A rerun replaces in place
Rerunning archive for the same slice SHALL replace that slice's marked sections and its source row in place, and SHALL NOT add a second copy. Text outside the marked sections SHALL stay as it is, except that archive MAY append rows to the `## Current design` table as the append-only requirement says. A slice block is history that only archive writes. A slice whose folder holds `ARCHIVED.md` and no `tasks.md` has been reduced to its record and SHALL NOT be archived again: archive SHALL say it was archived on the date `ARCHIVED.md` names and SHALL write nothing.

#### Scenario: Second run
- **WHEN** a slice already archived is archived again after a redraw
- **THEN** its sections and row are replaced and the page holds one copy

#### Scenario: Current design untouched by the block replace
- **WHEN** a slice already archived is archived again
- **THEN** no existing line of the `## Current design` section changes

#### Scenario: Slice already reduced
- **WHEN** archive is run on a slice whose folder holds only `ARCHIVED.md` and `source.json`
- **THEN** archive says the slice was archived on the date in `ARCHIVED.md`, that its working files are gone, and writes nothing
