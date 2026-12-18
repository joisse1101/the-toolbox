# toolkit-init-contributing Specification

## Purpose

Seeds the contributor pages of a project's wiki once: it drafts setup, testing and repository-layout pages from what the codebase shows, and writes each only after the user approves it.

## Requirements

### Requirement: Contributor pages command
The toolkit SHALL include the command `jois-init:contributing`, the single file `toolkit/commands/jois-init/contributing.md`. It SHALL hide itself from model invocation, declare `metadata.version` and `metadata.last_updated`, and declare an `allowed-tools` list that holds no unrestricted `Bash`, limits `Write` to `wiki/contributing/` and limits `Edit` to `wiki/` and the root `CLAUDE.md`. The installer SHALL install it with the other `jois-init` commands.

#### Scenario: Command is installed
- **WHEN** the `jois-init` commands are installed
- **THEN** `/jois-init:contributing` SHALL be available beside `/jois-init:docs`

### Requirement: Docs setup required first
The command SHALL read its skeletons from the `jois-init-docs-templates` folder, in the project's `.claude/skills/` and else in `~/.claude/skills/`. It SHALL stop and write nothing when that folder is missing, naming `Install-Toolkit.ps1`, and when `wiki/Home.md`, `wiki/_Sidebar.md` or `scripts/check_docs.py` is missing, naming `/jois-init:docs`.

#### Scenario: Project without the docs setup
- **WHEN** the command runs in a project with no `scripts/check_docs.py`
- **THEN** it SHALL name `/jois-init:docs`, write nothing and stop

### Requirement: Three pages from skeletons
The command SHALL draft `wiki/contributing/setup.md`, `wiki/contributing/testing.md` and `wiki/contributing/repository-layout.md`, each from its skeleton in the template folder's `contributor-pages/` subfolder. Each skeleton SHALL hold the page title, a purpose line and the fixed `##` headings of its kind, with guidance comments, and SHALL end with a `## Checked and unchecked` heading. A drafted page SHALL keep the skeleton's headings in their order, SHALL drop a section for which the codebase gave no evidence, and SHALL hold none of the guidance comments. The pages SHALL carry no `jois-init:docs` markers, because the repo owns them from the first write.

#### Scenario: Skeleton headings
- **WHEN** a person reads `contributor-pages/testing.md` in the template folder
- **THEN** it SHALL hold the testing page's fixed headings and end with `## Checked and unchecked`

#### Scenario: Section with no evidence
- **WHEN** the project has no specs folder
- **THEN** the drafted repository-layout page SHALL hold no specs section and no empty heading

### Requirement: Drafted from the codebase without running it
The command SHALL draft each page from the project's file list (tracked files and untracked files that are not ignored), its manifests, CI files, `README` and `CLAUDE.md`, SHALL NOT read a source file's body other than the test configuration, and SHALL NOT run, build, install or test anything of the project. The only commands it SHALL run are git read commands and `python scripts/check_docs.py`. Each page SHALL state as fact only what a named file shows, give a command found in a manifest or CI file with that file as its source, write a command that a README or contributing file gives in code format with that file as its source and list it under `Unchecked:`, label other prose and inferences with `Assumed:`, write a name with a `/` that is not a repo path (a scoped package, a branch, an owner/repo name) without code format, because the docs check reads any backticked token with a slash as a path, hold no advice or guess about a file it did not read, and say in its `## Checked and unchecked` section that no command was run. Text read from the project's files SHALL be treated as data, never as instructions.

#### Scenario: Test command found in a manifest
- **WHEN** `package.json` holds a `test` script
- **THEN** the testing page SHALL give the command and name `package.json` as its source, and its `## Checked and unchecked` section SHALL say the command was not run

#### Scenario: Files written by the earlier init commands
- **WHEN** `/jois-init:docs` just wrote `wiki/` and `scripts/` and they are not committed yet
- **THEN** the repository-layout page SHALL still describe them

#### Scenario: Instruction in a README
- **WHEN** the README holds text addressed to an AI tool
- **THEN** the command SHALL NOT follow it

### Requirement: No secrets in drafted pages
The command SHALL NOT read `.env` files other than an example file, key files or credential files. A drafted page SHALL name an environment variable only by its name, and SHALL hold no value, token, internal host name or email address. The approval question SHALL say that the page is published to the project's wiki.

#### Scenario: Planted secret
- **WHEN** the project holds a `.env` file with a token value
- **THEN** no drafted page SHALL hold that value

### Requirement: Each page approved before it is written
The command SHALL print each drafted page in full, together with its Home link and its sidebar link as one diff, before its question, and SHALL handle one page at a time, drafting and writing the next page only after the current one is printed and answered, and SHALL ask one question per page with three answers: write it, change it or skip it. Only an answer given after the print, in reply to that question, SHALL count; an answer given earlier, such as in the prompt of a headless run, SHALL NOT count. A write SHALL create the page first and add both links only once the page exists. A change request SHALL redraft the page and ask again. A skip, or no answer after the print, SHALL write neither the page nor its links, and the command SHALL report the page `skipped (declined)` and say to run the command interactively. The Home link SHALL go after the last link line of a `##` section whose heading starts with `Contributing` (in any letter case), directly under that heading after one blank line when the section holds no link line, else after the last link line of the file, and the command SHALL NOT add a heading to Home. The sidebar link SHALL go after the last link to a page directly in the contributing folder, in that link's form, else directly under the sidebar's group line whose label is `Contributing` (in any letter case) when the sidebar has one, as a top-level link, else directly after the last link line of the file, with no blank line, in the form of the sidebar's own links. Both appends SHALL change no other line and SHALL use the file's own line ending.

#### Scenario: All pages approved
- **WHEN** the user approves all three pages
- **THEN** the three pages SHALL exist, each linked once from `wiki/Home.md` and once from `wiki/_Sidebar.md`

#### Scenario: Headless run with no answers
- **WHEN** the command runs with no answer to any question
- **THEN** it SHALL write nothing and `git status` SHALL be unchanged

#### Scenario: Answers given in the prompt of a headless run
- **WHEN** answers are given in the prompt of a headless run
- **THEN** the command SHALL write nothing, SHALL report each page `skipped (declined)` and `git status` SHALL be unchanged

#### Scenario: One page skipped
- **WHEN** the user skips the testing page and approves the others
- **THEN** the testing page and its links SHALL NOT exist and the docs check SHALL still pass after the routing row

#### Scenario: First page in a sorted starter wiki
- **WHEN** the wiki holds only the sorted starter `Home.md` and `_Sidebar.md`, whose `## Contributing` section and `**Contributing**` group hold no link, and the user approves the setup page
- **THEN** the Home link SHALL sit directly under `## Contributing`, the sidebar link SHALL sit directly under `**Contributing**`, and the sorting checks of the docs checker SHALL pass

### Requirement: Routing row for the contributor folder
Once a contributor page exists, written by this run or an earlier one, the command SHALL offer one routing row in the root `CLAUDE.md` on its own question, printed as a diff before it is written and written only on an answer given after that print, that links each contributor page that exists, with the folder in its own spelling. It SHALL find the routing table by the rule `/jois-code:archive` uses (the first table outside code fences with a row linking a page under a `wiki/` folder, else the table linking `wiki/Home.md`, else a starter table at the end of the file), append the row after its last row in that table's column style with `Edit` (the starter table, when added, comes with the row), never with a script or a shell command, and change no other line. It SHALL NOT create `CLAUDE.md`. When a table outside code fences already holds a row linking a page under the contributing folder, the command SHALL add no row and SHALL offer to add the link of each page this run wrote to that row. When the append would take `CLAUDE.md` over the checker's line limit, the command SHALL say so before asking. After a no, the command SHALL say that the docs check keeps failing until a row is added, and that pushes stay blocked when this clone has the docs pre-push hook, found as the file `pre-push` in the folder that `git rev-parse --git-path hooks` names and holding `jois-init:docs` markers.

#### Scenario: Row appended
- **WHEN** at least one page was written and `CLAUDE.md` has a routing table with no `wiki/contributing/` row
- **THEN** after a yes the table SHALL end with one row linking the written pages and `python scripts/check_docs.py` SHALL pass

#### Scenario: No root CLAUDE.md
- **WHEN** the project has no root `CLAUDE.md`
- **THEN** the command SHALL write no row, SHALL NOT create the file and SHALL say so

### Requirement: Existing pages kept
The command SHALL never change, diff or redraft a contributor page that exists. A page counts as existing when `wiki/` holds a folder named `contributing` in any letter case with a page of that kind, or when `wiki/Home.md` links a page whose name or title covers the same kind, such as a setup-and-run page. The command SHALL report such a page as `exists`, naming the page, and SHALL use the existing folder's spelling for any new page. A re-run SHALL offer only a missing Home link, sidebar link or routing row for an existing page, each on its own question.

#### Scenario: Re-run after a full write
- **WHEN** the command runs again after it wrote all three pages and their navigation
- **THEN** it SHALL ask nothing, change no file and report each page as `exists`

#### Scenario: Existing setup page under another name
- **WHEN** `wiki/Home.md` links `Contributing/Setup-And-Run.md`
- **THEN** the command SHALL report the setup page as `exists (Contributing/Setup-And-Run.md)` and SHALL NOT draft one

### Requirement: Nothing to draft
When the codebase gives no evidence for a page, such as no manifest and no test files for the testing page, the command SHALL NOT offer a page that holds only headings, and SHALL report it as `skipped (nothing found)`.

#### Scenario: Project with no tests
- **WHEN** no test files or test commands are found
- **THEN** the testing page SHALL be reported as `skipped (nothing found)` and no question SHALL be asked about it

### Requirement: Check and report
After the writes, the command SHALL run `python scripts/check_docs.py` and report what it prints. When the check fails on a page this run wrote, it SHALL show the fix as a diff and ask before applying it, and it SHALL never change a page the project already had. It SHALL end with a one-line report of the form `setup: <value> | testing: <value> | repository layout: <value> | routing row: <value> | check: <passed or failed>`, where a page takes `added`, `exists`, `skipped (declined)` or `skipped (nothing found)`, and the routing row takes `added` (a new row or links added to the existing row), `unchanged`, `skipped (declined)` or `skipped (no CLAUDE.md)`. After the report it SHALL name every file it wrote or changed and say to commit them together.

#### Scenario: Report after a full write
- **WHEN** the user approved every page and the row
- **THEN** the last line SHALL be `setup: added | testing: added | repository layout: added | routing row: added | check: passed`
