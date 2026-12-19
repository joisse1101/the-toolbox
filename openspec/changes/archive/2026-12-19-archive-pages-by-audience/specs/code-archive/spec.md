## ADDED Requirements

### Requirement: A sorted wiki is detected by the docs standard
Archive SHALL treat the wiki as sorted when `wiki/Writing-The-Docs.md` exists and holds a `##` heading whose text starts with the word `Sorting`, matched in any letter case and outside code fences and HTML comments, as the docs checker reads it. It SHALL decide this once, before the page map, and the map SHALL say which layout it uses, sorted or folder. Every other wiki SHALL be archived by the folder layout and its navigation rules, as before.

#### Scenario: Sorted wiki
- **WHEN** `wiki/Writing-The-Docs.md` has a `## Sorting the pages` section
- **THEN** the map SHALL say the sorted layout is used

#### Scenario: Standard page without a Sorting section
- **WHEN** `wiki/Writing-The-Docs.md` exists and has no heading starting with `Sorting`
- **THEN** archive SHALL use the folder layout and its navigation rules

#### Scenario: No standard page
- **WHEN** the project has no `wiki/Writing-The-Docs.md`
- **THEN** archive SHALL use the folder layout and its navigation rules

### Requirement: A new topic in a sorted wiki gets a user page and a contributor page
In a sorted wiki, archive SHALL write a new topic as two pages named for the topic: a user page under `wiki/user-guide/` and a contributor page under `wiki/contributing/`, each in the component folder that covers the topic's code as the Sorting section says. The user page SHALL hold what `overview.md` holds in the folder layout. The contributor page SHALL hold what `reference.md` and `design.md` hold. A slice with nothing a user does or sees SHALL get no user page.

#### Scenario: Component folder reused or created
- **WHEN** a component folder under the audience folder covers the topic's code
- **THEN** the page SHALL go in it, and only when the audience folder has component folders and none fits SHALL the map name a new one and say it is new, which the map approval decides and run mode logs

#### Scenario: New topic split by audience
- **WHEN** the slice brings the new topic "Streaks" for the habits code and the wiki has `user-guide/habits/` and `contributing/habits/`
- **THEN** the map SHALL target `wiki/user-guide/habits/Streaks.md` and `wiki/contributing/habits/Streaks.md`, and no `overview.md`, `reference.md` or `design.md`

#### Scenario: Contributor page holds the history
- **WHEN** archive writes the new contributor page
- **THEN** it SHALL start with the page title, then the reference tables, `## Current design`, the slice's marked block and `## Sources`, and the user page SHALL hold no marker and no `## Sources`

#### Scenario: One-component project
- **WHEN** `wiki/contributing/` holds only pages directly in it and no component folder
- **THEN** the contributor page SHALL go directly in `wiki/contributing/`, beside them

#### Scenario: Nothing for users
- **WHEN** the slice changes nothing a user does or sees
- **THEN** archive SHALL write only the contributor page

### Requirement: Existing topics stay where they are
Archive SHALL NOT move, split or rename an existing topic page or folder in any layout. In a sorted wiki, a slice whose topic already has a folder of `overview.md`, `reference.md` and `design.md`, a flat topic page, or a user page and contributor page SHALL be folded into those pages where they are, and the map SHALL say which pages it extends. A single topic page under `wiki/user-guide/` SHALL count as the topic's user page, so the slice's contributor parts go to the topic's contributor page.

#### Scenario: Old folder in a sorted wiki
- **WHEN** a sorted wiki holds `wiki/contributing/habits/design.md` and the slice extends the habits topic
- **THEN** the slice's block SHALL go into that `design.md` and no contributor page SHALL be created for habits

#### Scenario: Single page under the user guide
- **WHEN** a sorted wiki holds `wiki/user-guide/Streaks.md` as the only page of the streaks topic
- **THEN** that page SHALL be the topic's user page and take the overview line, and the slice's reference facts, design parts and decisions SHALL go to a new contributor page

### Requirement: Links in a sorted wiki follow the page's folder
In a sorted wiki, archive SHALL add each created page's sidebar link to the sidebar group of its folder and its Home link to the Home heading of its folder, after the last link to a page directly in that folder and before the folder's subgroups, in the form of that sibling. A page in a folder that neither file has yet SHALL get a new sidebar group and a new Home heading, labelled by the folder name with `-` read as a space, at the end of its parent folder's group in the sidebar and at the end of its parent's section in Home, so both files list the folders in the same order. After the navigation edits, the docs check SHALL pass before archive commits.

#### Scenario: Page in an existing folder
- **WHEN** the sidebar's `Habits` group under `**Contributing**` links `contributing/habits/Rules.md` and archive creates `wiki/contributing/habits/Streaks.md`
- **THEN** the sidebar SHALL link `Streaks.md` directly after `Rules.md` in that group, and Home SHALL link it directly after `Rules.md` under `### Habits` of `## Contributing`

#### Scenario: Page in a new component folder
- **WHEN** archive creates `wiki/user-guide/payments/Checkout.md` and no `payments` folder exists under `user-guide/`
- **THEN** the sidebar SHALL end the `**User guide**` group with a `Payments` group that links the page, and Home SHALL end `## User guide` with `### Payments` that links it

#### Scenario: Missing audience group
- **WHEN** the sorted wiki has no `**Contributing**` sidebar group and no `## Contributing` Home heading, and archive creates a contributor page
- **THEN** archive SHALL add the group after `**User guide**` (or at the end of the sidebar when it has none) and the heading after the `## User guide` section and before `## About the docs`, so both files keep the same folder order

#### Scenario: Sorting check fails after the edits
- **WHEN** `python scripts/check_docs.py` reports a sorting problem after the navigation edits
- **THEN** archive SHALL name the file and line, SHALL NOT commit and SHALL NOT mark the slice archived

### Requirement: A contributor page takes every rule of a design page
In a sorted wiki, every rule that archive applies to a topic's `design.md` SHALL apply to the topic's contributor page: its `## Current design` section after the reference tables (under the page title when it has none), seeding a missing section, appending only, the marked slice blocks, rerun replacement in place, the Known limits section, the `## Sources` table and the links the slice record makes to it. A flat topic page SHALL mean a single page that covers a topic, wherever it sits.

#### Scenario: Rerun on a contributor page
- **WHEN** archive runs again for a slice whose block sits on `wiki/contributing/habits/Streaks.md`
- **THEN** it SHALL replace that block in place, keep `## Current design` and update the slice's `## Sources` row there

### Requirement: Routing rows in a sorted wiki follow the topic folders
In a sorted wiki, archive SHALL append one routing row for each topic folder of the checker's rule that the routing table lacks after its writes: each audience folder that holds a page at any depth, and each folder directly under `wiki/contributing/` that holds one. A row that links a page anywhere under a topic folder counts for that folder, so a row for `wiki/contributing/payments/` also covers `wiki/contributing/`. A row for a folder under `contributing/` SHALL link the topic's contributor page, and also its user page in the same cell when the slice wrote one. A row for `wiki/user-guide/` SHALL link the user page. The table is found, and the row written, as for the folder layout.

#### Scenario: New component folder
- **WHEN** archive creates `wiki/contributing/payments/Checkout.md` and the routing table has no row that links a page under `wiki/contributing/payments/`
- **THEN** archive SHALL append one row that links that page, and the user page in the same cell when it wrote one

#### Scenario: Folder already routed
- **WHEN** the routing table already links a page under `wiki/contributing/habits/`
- **THEN** a new page in that folder SHALL get no routing row

## MODIFIED Requirements

### Requirement: Each new page is listed in Home and the sidebar
In a wiki that is not sorted, for each wiki page it creates, archive SHALL add one link to `wiki/Home.md` and one to `wiki/_Sidebar.md`. Each link SHALL go after the last link to a page in the same folder, in the form of that sibling. A page in a folder neither file links yet SHALL start a new group at the end of the file's list. Neither file SHALL get a `## Sources` row. A sorted wiki SHALL follow "Links in a sorted wiki follow the page's folder" instead.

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
In a wiki that is not sorted, for each wiki folder it creates directly under `wiki/`, archive SHALL append one row to the routing table of the root `CLAUDE.md`, after its last row and in its column style. The row SHALL name the area of code and link the folder's first page. When the slice adds a user guide page, the row SHALL also link that page in the same cell. Archive SHALL find the table by its links, as the scenarios below say, in both layouts. A sorted wiki SHALL get its rows by "Routing rows in a sorted wiki follow the topic folders" instead.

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

### Requirement: Home links placed by audience
In a wiki that is not sorted, when `wiki/Home.md` holds a `##` heading whose text starts with `Using` and one whose text starts with `Contributing`, both matched in any letter case, archive SHALL put each new Home link in the section for its page's audience. A section runs from its heading to the next `##` heading or the end of the file. `overview.md` and a flat topic page SHALL go under Using, and `reference.md` and `design.md` SHALL go under Contributing. In its section, the link SHALL go after the last link to a page in the same folder, in that sibling's form, or else start a new group at the end of that section. When Home lacks either heading, archive SHALL use the sibling rule of the whole file. The page map SHALL say which rule placed each Home link: audience, sibling or folder. The sidebar placement SHALL NOT change. A sorted wiki SHALL place its Home links by "Links in a sorted wiki follow the page's folder".

#### Scenario: Home split by audience
- **WHEN** Home has `## Using` and `## Contributing` sections and archive creates `wiki/payments/overview.md` and `wiki/payments/design.md`
- **THEN** the overview link SHALL end the Using section and the design link SHALL end the Contributing section

#### Scenario: Sibling in the same section
- **WHEN** Home's Contributing section already links `habits/design.md` and archive creates `wiki/habits/reference.md`
- **THEN** the reference link SHALL go directly after the `habits/design.md` line in the Contributing section

#### Scenario: Home without audience headings
- **WHEN** Home has no `##` heading starting with `Using`
- **THEN** archive SHALL place every Home link by the sibling rule of the whole file, as before

#### Scenario: Sorted Home is not read for Using
- **WHEN** the wiki is sorted and Home has `## User guide` and `## Contributing`
- **THEN** archive SHALL place each Home link by its folder and the map SHALL say "folder"

#### Scenario: Run mode names the section
- **WHEN** archive runs in run mode and places a Home link by audience
- **THEN** its `decisions.md` bullet for that link SHALL name the section

### Requirement: A glossary entry follows the docs standard
An entry SHALL hold the term's meaning in one to three plain sentences: the lexicon definition as written when it has three sentences or fewer, otherwise a shortening that keeps its meaning. Then it SHALL hold `Part of [<parent>](#<anchor>).` when the term has a parent with an entry (`Part of <parent>.` when the parent has none), and `See [<topic>](<page>).` linking the topic page the slice went to: the topic's `overview.md`, its flat topic page, or in a sorted wiki its user page, or its contributor page when it has no user page. Those two lines SHALL NOT count toward the three sentences, and an entry SHALL link no other term. The `Avoid` and `Notes` columns SHALL NOT be copied.

#### Scenario: Child term
- **WHEN** archive adds `Best streak`, whose parent `Streak` gets an entry in the same run
- **THEN** the entry SHALL hold `Part of [Streak](#streak).` and a See link to the topic page

#### Scenario: Long definition
- **WHEN** a lexicon definition has five sentences
- **THEN** the entry SHALL hold one to three sentences that keep its meaning

#### Scenario: See link in a sorted wiki
- **WHEN** the slice went to `wiki/user-guide/habits/Streaks.md` and `wiki/contributing/habits/Streaks.md`
- **THEN** the See link SHALL be `See [Streaks](user-guide/habits/Streaks.md).`

### Requirement: The glossary page is a navigation-linked flat page with no slice content
When archive creates `wiki/Glossary.md`, it SHALL add a link to it in `wiki/Home.md` and in `wiki/_Sidebar.md` by the navigation rules for a created flat page, and SHALL add no routing row. In a sorted wiki the glossary is a root page, so its sidebar link SHALL go in the root block and its Home link under `## About the docs`. The page SHALL hold no archive markers, no `## Current design` section and no `## Sources` table. Archive SHALL write the glossary before the other pages of that step, SHALL then run `read-slice-terms.mjs` again with `--glossary wiki/Glossary.md`, SHALL take every link anchor from that second run, and SHALL correct a `Part of` anchor in an entry added in this run when it differs.

#### Scenario: Glossary created
- **WHEN** archive creates `wiki/Glossary.md`
- **THEN** `wiki/Home.md` and `wiki/_Sidebar.md` SHALL each get one link to it, and `python scripts/check_docs.py` SHALL pass with no hand fix

#### Scenario: Glossary created in a sorted wiki
- **WHEN** archive creates `wiki/Glossary.md` in a sorted wiki
- **THEN** the sidebar SHALL link it in its root block and Home SHALL link it under `## About the docs`
