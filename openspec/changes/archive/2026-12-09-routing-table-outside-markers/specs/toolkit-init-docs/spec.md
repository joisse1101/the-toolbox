# Spec Delta

## ADDED Requirements

### Requirement: Routing table owned by the repo
The `CLAUDE.md` routing section SHALL hold, between `jois-init:docs` markers, only its heading and its fixed bullets, one of which asks for one row per topic folder. The routing table SHALL sit directly below the end marker, with no markers of its own. The repo SHALL own the table from its first write, and a re-run SHALL NOT compare it with the template or change its rows.

#### Scenario: Fresh routing section
- **WHEN** the command adds the routing section to a `CLAUDE.md` that has none
- **THEN** the heading and bullets SHALL sit between the markers and the starter table, with its one Home row, SHALL sit directly below the end marker

#### Scenario: Rows added by the project
- **WHEN** the project has added rows to a routing table that sits outside the markers and the command runs again
- **THEN** the table SHALL be unchanged and the command SHALL NOT ask about it

### Requirement: Re-run moves a routing table out of the block
When a re-run finds a table between the `CLAUDE.md` routing markers, the command SHALL propose, as one diff with one question, a file that keeps every row and every hand-written line. A yes SHALL write it and report `replaced`. A no SHALL leave the file as it is and report `skipped (declined)`.

#### Scenario: Table moved below the block
- **WHEN** the block holds a table with rows the project added and no routing table sits outside the markers
- **THEN** the diff SHALL move the whole table, word for word, to directly below the end marker and leave only the heading and bullets between the markers

#### Scenario: Hand text above the heading kept
- **WHEN** the block holds hand-written lines between the begin marker and the `## Where the docs are` heading
- **THEN** the diff SHALL move those lines, word for word, to directly above the begin marker

#### Scenario: Rows merged into the table outside
- **WHEN** a table outside the markers already has a row that links a page under a `wiki/` folder, and the block holds a table too
- **THEN** the diff SHALL append to the outside table each row of the inside table whose links that table lacks, in the outside table's column style, and SHALL remove the inside table

#### Scenario: Migration declined
- **WHEN** the user answers no to the migration
- **THEN** `CLAUDE.md` SHALL be unchanged and the report SHALL show `CLAUDE.md routing: skipped (declined)`

#### Scenario: Declined migration still passes the check
- **WHEN** the migration was declined and every topic folder has a row in the table inside the markers
- **THEN** the shipped checker SHALL report no routing problem

## MODIFIED Requirements

### Requirement: Re-run replaces in place
Everything the command manages SHALL sit between `jois-init:docs` begin and end marker comments in the file's own comment syntax, except the starter wiki pages `wiki/Home.md` and `wiki/_Sidebar.md` and the `CLAUDE.md` routing table, which carry no markers because the repo owns them. A re-run SHALL replace the content between the markers in place and SHALL NOT add a second copy. When the content between the markers differs from the template, ignoring line endings, the command SHALL show the diff and ask before replacing it, and SHALL leave the block as it is after a no. A re-run SHALL NOT change an existing starter wiki page.

#### Scenario: Second run
- **WHEN** the command runs twice in the same repo and the user agrees both times
- **THEN** every managed block SHALL appear exactly once and the second report SHALL show the blocks as replaced or unchanged

#### Scenario: Project text kept
- **WHEN** a file holds text outside the markers
- **THEN** a re-run SHALL leave that text as it was

#### Scenario: Block edited by hand
- **WHEN** the content between the markers differs from the template
- **THEN** the command SHALL show the diff and ask before replacing it

#### Scenario: Replacement declined
- **WHEN** the user answers no to replacing a block that differs from the template
- **THEN** the block SHALL be left as it is and the report SHALL show the part as `skipped (declined)`

#### Scenario: Starter pages edited by hand
- **WHEN** the command runs again in a repo whose `wiki/Home.md` and `wiki/_Sidebar.md` were edited
- **THEN** both files SHALL be unchanged and the command SHALL NOT ask about them

#### Scenario: Old script block replaced
- **WHEN** an installed script holds the generator from an earlier version between its markers
- **THEN** the command SHALL show the diff against the current template and ask before replacing the block

### Requirement: No silent overwrite
The command SHALL NOT overwrite an existing `CLAUDE.md`, workflow file or PR template that holds no `jois-init:docs` markers without first showing the diff and getting a yes.

#### Scenario: Existing workflow without markers
- **WHEN** `.github/workflows/wiki-publish.yml` exists with different content and no markers
- **THEN** the command SHALL show the diff and ask before changing the file

#### Scenario: Existing CLAUDE.md
- **WHEN** a root `CLAUDE.md` exists
- **THEN** the command SHALL offer the routing section as an addition, with its heading and bullets between markers and the starter table below them, and SHALL NOT rewrite the rest of the file

#### Scenario: Existing CLAUDE.md with its own routing table
- **WHEN** a root `CLAUDE.md` with no markers already holds a table with a row that links a page under a `wiki/` folder
- **THEN** the command SHALL offer only the heading and bullets between markers, SHALL NOT add a second table, and SHALL leave the existing table as it is

### Requirement: Recursive docs check
The shipped checker SHALL scan every markdown page under `wiki/` at any depth, plus the root and one-level-nested `CLAUDE.md` files. It SHALL fail and name `file:line` for a relative link that does not resolve, a page not linked from `_Sidebar.md`, a page linked more than once from `_Sidebar.md`, a sidebar that links `Home.md` more than once, a page not linked from `Home.md`, a link in a `CLAUDE.md` that points under `wiki/` to a file that does not exist, a repo path in inline code that does not exist, and a `CLAUDE.md` over its size limit. A path ignored by git, and a line carrying the ignore marker, SHALL be exempt from the path check. A page missing from the sidebar SHALL be reported once.

#### Scenario: Broken link two folders deep
- **WHEN** `wiki/architecture/billing/refunds.md` links to a page that does not exist
- **THEN** the checker SHALL exit with failure and print the page, the line and the link

#### Scenario: Missing code path in a nested page
- **WHEN** a nested page names `` `src/billing/refund.py` `` in inline code and that file does not exist
- **THEN** the checker SHALL exit with failure and name the page, the line and the path

#### Scenario: Orphan nested page
- **WHEN** a nested page is linked from `_Sidebar.md` but not from `Home.md`
- **THEN** the checker SHALL report it as an orphan of `Home.md`

#### Scenario: Page missing from the sidebar
- **WHEN** a nested page is linked from `Home.md` but not from `_Sidebar.md`
- **THEN** the checker SHALL report it once, naming the page and `_Sidebar.md`

#### Scenario: Broken wiki link in a nested CLAUDE.md
- **WHEN** `src/CLAUDE.md` links `../wiki/Missing.md` and that file does not exist
- **THEN** the checker SHALL exit with failure and name `src/CLAUDE.md`, the line and the link

### Requirement: Hand-written sidebar kept complete
The shipped checker SHALL require every page under `wiki/` except `Home.md` and `_Sidebar.md` to be linked exactly once from `_Sidebar.md`, SHALL allow `_Sidebar.md` to link `Home.md` at most once, SHALL require every link in `_Sidebar.md` to resolve to a page, and SHALL NOT require `Home.md` or `_Sidebar.md` to match any generated text. The shipped builder SHALL NOT write or regenerate either file and SHALL NOT offer an option to do so.

#### Scenario: Page listed twice
- **WHEN** a page is linked twice from `_Sidebar.md`
- **THEN** the checker SHALL exit with failure and name the page and the sidebar

#### Scenario: Broken sidebar link
- **WHEN** `_Sidebar.md` links `architecture/gone.md` and that page does not exist
- **THEN** the checker SHALL exit with failure and name `wiki/_Sidebar.md`, the line and the link

#### Scenario: Sidebar links Home
- **WHEN** `_Sidebar.md` links `Home.md` once, as its first entry
- **THEN** the checker SHALL report no sidebar problem for that link

#### Scenario: Sidebar links Home twice
- **WHEN** `_Sidebar.md` links `Home.md` twice
- **THEN** the checker SHALL exit with failure and name the sidebar and the second line

#### Scenario: Reading order kept
- **WHEN** the sidebar lists its pages in an order that is not alphabetical and every page is linked once
- **THEN** the checker SHALL pass

#### Scenario: Old generated sidebar fails once
- **WHEN** a repo on an earlier version keeps its generated sidebar, which links `Home.md` once and misses one page
- **THEN** the checker SHALL fail once, on the missing page, and SHALL NOT report the Home link

### Requirement: OpenSpec archive guidance
When the project has an `openspec/config.yaml`, the command SHALL offer archive guidance between `jois-init:docs` markers. The guidance SHALL tell the archiver to update the affected page in `wiki/` first, to list each new page in `wiki/_Sidebar.md`, to link a new topic folder from `wiki/Home.md` and give it a row in the `CLAUDE.md` routing table, and then to run the checker and fix every problem it reports. It SHALL NOT touch the guidance managed by `jois-init:opsx`.

#### Scenario: Both commands managed
- **WHEN** `openspec/config.yaml` holds `jois-init:opsx` blocks and the user agrees
- **THEN** the new block SHALL sit between its own markers and the `jois-init:opsx` blocks SHALL be unchanged

#### Scenario: Guidance names the navigation edits
- **WHEN** the guidance block is added
- **THEN** it SHALL name `wiki/_Sidebar.md`, `wiki/Home.md`, the routing table in `CLAUDE.md` and `python scripts/check_docs.py`
