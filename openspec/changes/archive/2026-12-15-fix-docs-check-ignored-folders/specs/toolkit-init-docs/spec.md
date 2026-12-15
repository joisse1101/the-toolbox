# Spec Delta

## MODIFIED Requirements

### Requirement: Recursive docs check
The shipped checker SHALL scan every markdown page under `wiki/` at any depth, plus the root and one-level-nested `CLAUDE.md` files. It SHALL fail and name `file:line` for a relative link that does not resolve, a page not linked from `_Sidebar.md`, a page linked more than once from `_Sidebar.md`, a sidebar that links `Home.md` more than once, a page not linked from `Home.md`, a link in a `CLAUDE.md` that points under `wiki/` to a file that does not exist, a repo path in inline code that does not exist, and a `CLAUDE.md` over its size limit. A path ignored by git, and a line carrying the ignore marker, SHALL be exempt from the path check. A path that names a missing folder SHALL count as ignored when a `.gitignore` rule written for folders (ending in `/`) ignores it, whether or not the inline path ends in `/`. Only a rule with a non-empty pattern that does not start with `!` SHALL count, so a blank `.gitignore` line, which git reads as an empty pattern in a CRLF checkout, exempts nothing and does not hide a real rule above it. A page missing from the sidebar SHALL be reported once.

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

#### Scenario: Missing folder ignored by a folder rule
- **WHEN** `.gitignore` holds `dist/`, the folder `build/dist` does not exist, and a page names `` `build/dist` `` or `` `build/dist/` `` in inline code
- **THEN** the checker SHALL report no problem for that path

#### Scenario: Missing path that no rule ignores
- **WHEN** a page names a missing folder in inline code and no `.gitignore` rule ignores it
- **THEN** the checker SHALL still report that the path does not exist

#### Scenario: Blank line in a CRLF .gitignore
- **WHEN** `.gitignore` has CRLF line endings and a blank line, and a page names a missing path ending in `/` that no rule ignores
- **THEN** the checker SHALL report that the path does not exist

### Requirement: No silent overwrite
The command SHALL NOT overwrite an existing `CLAUDE.md` or workflow file that holds no `jois-init:docs` markers without first showing the diff and getting a yes.

#### Scenario: Existing workflow without markers
- **WHEN** `.github/workflows/wiki-publish.yml` exists with different content and no markers
- **THEN** the command SHALL show the diff and ask before changing the file

#### Scenario: Existing CLAUDE.md
- **WHEN** a root `CLAUDE.md` exists
- **THEN** the command SHALL offer the routing section as an addition, with its heading and bullets between markers and the starter table below them, and SHALL NOT rewrite the rest of the file

#### Scenario: Existing CLAUDE.md with its own routing table
- **WHEN** a root `CLAUDE.md` with no markers already holds a table with a row that links a page under a `wiki/` folder
- **THEN** the command SHALL offer only the heading and bullets between markers, SHALL NOT add a second table, and SHALL leave the existing table as it is

#### Scenario: Unmarked script with the repo's own edits
- **WHEN** a whole-file template such as `scripts/check_docs.py` exists with no markers and differs from the template
- **THEN** the question SHALL say that the file has no markers, name the repo's own edits by a short summary of the diff, and say that a yes replaces the file and loses those edits
- **AND** when a line in the file states that the repo owns it, the question SHALL name that line
