# toolkit-init-docs Specification

## Purpose

Sets up, in any repository, a docs process where nested pages under `wiki/` are the source of truth and are checked for drift: on every pull request on GitHub, and by a local pre-push hook on GitLab. The pages are mirrored one way to the GitHub wiki by a workflow, or to the GitLab wiki by a script run by hand.

## Requirements

### Requirement: Docs setup command
The toolkit SHALL include the command `jois-init:docs`, the single file `toolkit/commands/jois-init/docs.md`. It SHALL hide itself from model invocation, declare a narrow `allowed-tools` list and `metadata.version` and `metadata.last_updated`, and work in the project it runs in. The installer SHALL install it with the other `jois-init` commands.

#### Scenario: Command is installed
- **WHEN** the installer runs with global scope and no item name
- **THEN** `~/.claude/commands/jois-init/docs.md` SHALL exist

#### Scenario: Command is hidden and versioned
- **WHEN** `docs.md` lacks `disable-model-invocation: true` or `metadata.version`
- **THEN** the toolkit check SHALL fail and name the file

### Requirement: Check before writing
The command SHALL first check the project (a git repo, the host of the `origin` remote, an existing `wiki/`, a root `CLAUDE.md`, an `openspec/config.yaml`) and report what it found before it writes anything.

#### Scenario: Not a git repository
- **WHEN** the command runs in a folder that is not a git repository
- **THEN** it SHALL say so and write nothing

#### Scenario: Findings reported first
- **WHEN** the command runs in a repo with a `wiki/` folder and no root `CLAUDE.md`
- **THEN** it SHALL report both facts before its first question about a write

### Requirement: Each write asked on its own
The command SHALL ask about each write as its own yes/no question, in plain words, saying why the write is needed and what it changes. It SHALL NOT combine two writes in one question and SHALL NOT write after a no.

#### Scenario: Separate questions
- **WHEN** the command is about to add the checker and the publish workflow
- **THEN** it SHALL ask about them in two separate questions

#### Scenario: A no is respected
- **WHEN** the user answers no to adding the docs-check workflow
- **THEN** the command SHALL leave `.github/workflows/docs-check.yml` untouched and carry on with the next write

### Requirement: Nested docs layout
The command SHALL set up the docs under `wiki/` at the repo root as pages in the tree of audience, component and layer folders that the docs standard describes, with a hand-written `Home.md` and a hand-written `_Sidebar.md` at the top of `wiki/`. It SHALL NOT create a `docs/wiki/` folder. The flat pages for the GitHub wiki SHALL be built only in a temporary folder, never in the repo.

#### Scenario: Fresh repo
- **WHEN** the command runs in a repo with no `wiki/` and the user agrees to the skeleton
- **THEN** `wiki/Home.md` and `wiki/_Sidebar.md` SHALL exist and no `docs/wiki/` folder SHALL be created

### Requirement: Re-run replaces in place
Everything the command manages SHALL sit between `jois-init:docs` begin and end marker comments in the file's own comment syntax, except the starter wiki pages `wiki/Home.md` and `wiki/_Sidebar.md`, the `CLAUDE.md` routing table and the `## This project's conventions` section of `wiki/Writing-The-Docs.md`, which carry no markers because the repo owns them. A re-run SHALL replace the content between the markers in place and SHALL NOT add a second copy. A re-run SHALL NOT change text outside the markers, except a hand-written `operations.archive.guidance` entry that names `wiki/` and that the user agreed to remove. When the content between the markers differs from the template, ignoring line endings, the command SHALL show the diff and ask before replacing it, and SHALL leave the block as it is after a no. A re-run SHALL NOT change an existing starter wiki page, except to append the link to the docs standard page after its own yes.

#### Scenario: Second run
- **WHEN** the command runs twice in the same repo and the user agrees both times
- **THEN** every managed block SHALL appear exactly once and the second report SHALL show the blocks as replaced or unchanged

#### Scenario: Project text kept
- **WHEN** a file holds text outside the markers
- **THEN** a re-run SHALL leave that text as it was, except a hand-written archive guidance entry the user agreed to remove

#### Scenario: Block edited by hand
- **WHEN** the content between the markers differs from the template
- **THEN** the command SHALL show the diff and ask before replacing it

#### Scenario: Replacement declined
- **WHEN** the user answers no to replacing a block that differs from the template
- **THEN** the block SHALL be left as it is and the report SHALL show the part as `skipped (declined)`

#### Scenario: Starter pages edited by hand
- **WHEN** the command runs again in a repo whose `wiki/Home.md` and `wiki/_Sidebar.md` were edited and already link `Writing-The-Docs.md`
- **THEN** both files SHALL be unchanged and the command SHALL NOT ask about them

#### Scenario: Old script block replaced
- **WHEN** an installed script holds the generator from an earlier version between its markers
- **THEN** the command SHALL show the diff against the current template and ask before replacing the block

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

### Requirement: One-line report
The command SHALL end with a one-line report, in the style of `jois-init:opsx`, stating what was added, replaced, unchanged or skipped. The report SHALL start with the host, followed by a `wiki sort` field whose value is `unchanged` (already sorted or no pages), `replaced` (migrated) or `skipped (declined)`. On GitHub it SHALL hold a `workflows` field. On GitLab it SHALL hold `publisher` and `pre-push hook` fields and no `workflows` field. On every host it SHALL end with a `docs standard` field for `wiki/Writing-The-Docs.md` and its two link appends.

#### Scenario: Report after a full setup
- **WHEN** the command finishes a setup in which the user agreed to every write
- **THEN** the last line SHALL list each part (wiki sort, checker, builder, workflows, `CLAUDE.md` routing, OpenSpec guidance, docs standard) as added, replaced, unchanged or skipped, and SHALL hold no `PR line` field

#### Scenario: Report on GitLab
- **WHEN** the command finishes on GitLab
- **THEN** the last line SHALL start with `host: gitlab` and hold `publisher` and `pre-push hook` fields and no `workflows` field

#### Scenario: Report on an unknown host
- **WHEN** the host is not known and the user agreed to the page
- **THEN** the last line SHALL start with `host: unknown` and show `docs standard: added`

#### Scenario: Report after a migration
- **WHEN** the user agreed to the migration
- **THEN** the last line SHALL show `wiki sort: replaced` directly after the host

### Requirement: Setup notes stated
The command SHALL tell the user, for the project's host, what the repo needs for publishing to work. On both hosts it SHALL also say that publishing deletes every wiki page that is not in `wiki/`.

#### Scenario: Notes after the workflow is added
- **WHEN** the user agrees to the publish workflow
- **THEN** the command SHALL state four facts before it ends: the wiki enabled, a first wiki page created once in the web interface, Actions workflow permission set to read and write, and that publishing deletes pages not in `wiki/`

#### Scenario: Notes after the publisher is added
- **WHEN** the host is GitLab and the user agrees to the publisher
- **THEN** the command SHALL state, before it ends: the wiki turned on, a token that can push to the wiki in `WIKI_PUSH_TOKEN` or a saved login, publishing by hand from the default branch after a merge, the hook installed once per clone, that the hook checks the working tree, and that publishing deletes pages not in `wiki/`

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

### Requirement: Flattened wiki output
The shipped builder SHALL produce a flat set of pages for the GitHub wiki: each page's path under `wiki/` becomes one file name with the folders joined by hyphens, every internal link is rewritten to the target's flat name without `.md`, and anchors are kept. It SHALL refuse to produce output when two pages would get the same flat name.

#### Scenario: Nested page flattened
- **WHEN** the builder runs on `wiki/architecture/billing/refunds.md`
- **THEN** the output SHALL hold `architecture-billing-refunds.md`

#### Scenario: Link rewritten
- **WHEN** `architecture/billing/refunds.md` links to `../orders/lifecycle.md#states`
- **THEN** the output link SHALL point at `architecture-orders-lifecycle#states`

#### Scenario: Name collision
- **WHEN** `wiki/a-b.md` and `wiki/a/b.md` both exist
- **THEN** the builder SHALL fail and name both files

### Requirement: One-way publish
The shipped publish workflow SHALL run on a push to the default branch that changes `wiki/**`, mirror the builder's flat output into the repo's wiki, delete wiki pages that are not in that output, commit as the Actions bot only when something changed, and fail the run when the push fails. It SHALL NOT sync wiki edits back to the repo.

#### Scenario: Unrelated push
- **WHEN** a push to the default branch changes no file under `wiki/`
- **THEN** the workflow SHALL NOT run

#### Scenario: Removed page
- **WHEN** a page is deleted from `wiki/` and the change is pushed
- **THEN** the wiki SHALL no longer hold its flat page after the run

#### Scenario: Nothing changed
- **WHEN** the wiki already matches the output
- **THEN** the workflow SHALL end without a commit

### Requirement: Warning about wiki edits
Before it overwrites the wiki, the publish workflow SHALL list wiki commits that were not made by the Actions bot since its last publish and raise a warning naming them. It SHALL still publish. It SHALL find its last publish by the bot's author name matched as fixed text, so the brackets in `github-actions[bot]` are not read as a pattern.

#### Scenario: Web edit present
- **WHEN** someone edited a wiki page in the browser after the last publish
- **THEN** the run SHALL show a warning listing that commit and SHALL then overwrite the page

#### Scenario: Web edit before the last publish
- **WHEN** a wiki page was edited in the browser, a later run published over it, and nobody edited the wiki since
- **THEN** the next run SHALL find that publish as its last one and SHALL raise no warning

### Requirement: Docs check on every pull request
The shipped docs-check workflow SHALL run the checker on every pull request, not only those that change docs.

#### Scenario: Code rename breaks a path
- **WHEN** a pull request renames a file that a page names in inline code
- **THEN** the docs-check workflow SHALL fail

### Requirement: OpenSpec archive guidance
When the project has an `openspec/config.yaml`, the command SHALL offer archive guidance between `jois-init:docs` markers in `operations.archive.guidance`, as part of the OpenSpec guidance write. The guidance SHALL tell the archiver to check, before archiving, that the docs work the change planned is done, and not to do that work itself: each page of the proposal's "Wiki pages" list exists when it is listed as `added` and is gone when it is listed as `removed`, every task in `tasks.md` that starts with `Docs task:` is ticked, and `python scripts/check_docs.py` passes. A page listed as `modified` that the archiver cannot confirm as changed SHALL be reported as a warning, not as a failure. When a check fails, the guidance SHALL tell the archiver to name what is missing, archive nothing and say to add or finish a docs task and run apply again. A proposal whose list says `Wiki pages: none` SHALL get the docs check only. A change whose proposal has no "Wiki pages" heading or line was planned before these rules, and the guidance SHALL tell the archiver to update the affected page in `wiki/` for it as before: list each new page in `wiki/_Sidebar.md`, give a new folder its sidebar group, its `wiki/Home.md` heading and, where the routing rule needs one, a row in the `CLAUDE.md` routing table, follow the apply guidance for how to write the page (the `## Current design` rule, and `wiki/Writing-The-Docs.md` when it exists), then run the checker and fix every problem it reports. It SHALL NOT touch the guidance managed by `jois-init:opsx`.

#### Scenario: Both commands managed
- **WHEN** `openspec/config.yaml` holds `jois-init:opsx` blocks and the user agrees
- **THEN** the new blocks SHALL sit between their own markers and the `jois-init:opsx` blocks SHALL be unchanged

#### Scenario: Guidance checks instead of doing
- **WHEN** the archive block is added
- **THEN** it SHALL name the proposal's "Wiki pages" list, the docs tasks in `tasks.md` and `python scripts/check_docs.py`, and SHALL say to archive nothing and name what is missing when a check fails

#### Scenario: Guidance names the navigation edits
- **WHEN** the archive block is added
- **THEN** it SHALL say that a change whose proposal has no "Wiki pages" list gets its pages updated at archive, naming `wiki/_Sidebar.md`, `wiki/Home.md`, the routing table in `CLAUDE.md` and `python scripts/check_docs.py`

#### Scenario: Guidance names the current design section
- **WHEN** the archive block is added
- **THEN** its older-change path SHALL point to the apply guidance and name `## Current design`

#### Scenario: Guidance points to the docs standard
- **WHEN** the archive block is added
- **THEN** its older-change path SHALL name `wiki/Writing-The-Docs.md` and say to follow it only when the page exists

### Requirement: Shipped scripts are tested
The templates the command ships SHALL include tests for the checker, the builder and the GitLab publisher. The tests SHALL cover a nested page for each check, for flattening and for the GitLab page layout, and SHALL publish only to a local bare repository. The toolkit's checks SHALL fail when a template is missing its tests.

#### Scenario: Nested coverage
- **WHEN** the shipped tests run against a minimal tree with a page two folders deep
- **THEN** each check and the flattening SHALL be exercised on that page

#### Scenario: Publisher tested offline
- **WHEN** the publisher's tests run
- **THEN** they SHALL publish to a local bare repository and reach no network host

### Requirement: Self-contained template package
The templates SHALL ship in one folder under `toolkit/skills/`, `jois-init-docs-templates`, that holds everything `/jois-init:docs` copies, the two guidance templates `/jois-init:opsx` writes, in its `opsx/` folder, the read-only check in its `check/` folder and the migration script in its `migrate/` folder, so that installing the toolkit by copy gives both commands, the check and the migration their templates without any other file from the repository.

#### Scenario: Project-scope install
- **WHEN** the installer runs with project scope for the command and for the template skill
- **THEN** the command SHALL find every template in that project's skills folder

#### Scenario: opsx templates in the package
- **WHEN** the template skill is installed
- **THEN** its `opsx/` folder SHALL hold the apply and the archive guidance templates of `/jois-init:opsx`

#### Scenario: Migration script in the package
- **WHEN** the template skill is installed
- **THEN** its `migrate/` folder SHALL hold the migration script, and the command SHALL copy nothing from that folder into the project

### Requirement: Publish workflow runs the builder
The shipped checker SHALL fail when `.github/workflows/wiki-publish.yml` exists and no non-comment line in it runs `build_wiki.py` with `--out`. It SHALL name `file:line` and say that `.md` links would reach the wiki unrewritten. It SHALL pass when the file does not exist, and it SHALL NOT depend on which folder holds the scripts.

#### Scenario: Shipped workflow passes
- **WHEN** the checker runs against the shipped `wiki-publish.yml`
- **THEN** the workflow check SHALL pass

#### Scenario: Plain copy of wiki/
- **WHEN** the workflow copies `wiki/` with `rsync` and has no step that runs `build_wiki.py --out`
- **THEN** the checker SHALL exit with failure and name the workflow file and the missing builder

#### Scenario: Builder named only in a comment
- **WHEN** `build_wiki.py --out` appears only on a comment line of the workflow
- **THEN** the checker SHALL exit with failure

#### Scenario: No publish workflow
- **WHEN** the repo has no `.github/workflows/wiki-publish.yml`
- **THEN** the workflow check SHALL pass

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

### Requirement: Starter wiki pages
The command SHALL ship a starter `wiki/Home.md` and a starter `wiki/_Sidebar.md` as template files with no markers and no generated block. It SHALL write each only when it is missing and SHALL state that the repo edits them by hand. The starter wiki SHALL be flat, with the pages directly in `wiki/`. The starter files, together with the starter `wiki/Writing-The-Docs.md`, SHALL pass the shipped checker without edits. The routing table in the `CLAUDE.md` starter SHALL link only pages the starter wiki holds.

#### Scenario: Starter passes the checker
- **WHEN** the command writes the starter pages and the docs standard page in a repo with no `wiki/` and the checker runs
- **THEN** the checker SHALL print its one-line pass

#### Scenario: Existing Home kept
- **WHEN** `wiki/Home.md` already exists and `wiki/_Sidebar.md` does not
- **THEN** the command SHALL write only `wiki/_Sidebar.md` and leave `Home.md` unchanged apart from the link append it asks about

### Requirement: Topic folders reachable from every navigation file
The shipped checker SHALL fail, once per topic folder, when the topic is missing from `Home.md`, from `_Sidebar.md` or from the routing table of the root `CLAUDE.md`. A topic folder is an audience folder directly under `wiki/` that holds at least one page at any depth, or a folder directly under `wiki/contributing/` that holds at least one page at any depth. A topic has a `Home.md` or `_Sidebar.md` entry when a page under it is linked there, and a routing row when a table row of the root `CLAUDE.md` links a page under it.

#### Scenario: New topic with no navigation at all
- **WHEN** `wiki/contributing/payments/overview.md` exists and none of `Home.md`, `_Sidebar.md` or the root `CLAUDE.md` links a page under `wiki/contributing/payments/`
- **THEN** the checker SHALL exit with failure and report the page as an orphan of `Home.md`, report it as missing from `_Sidebar.md`, and report that topic `contributing/payments` has no routing row

#### Scenario: Routing row missing only
- **WHEN** a topic's pages are linked from `Home.md` and `_Sidebar.md` and no table row of the root `CLAUDE.md` links a page under the topic
- **THEN** the checker SHALL exit with failure with one problem that names `CLAUDE.md` and the topic folder

#### Scenario: Routing row present
- **WHEN** a table row of the root `CLAUDE.md` links `wiki/contributing/payments/overview.md`
- **THEN** the checker SHALL NOT report a routing problem for `contributing/payments`, even when that row links only one of the topic's pages

#### Scenario: Link under a nested folder counts
- **WHEN** a table row links `wiki/contributing/viewer/shared/Logic-Layer.md`
- **THEN** the checker SHALL treat the topics `contributing` and `contributing/viewer` as having a routing row

#### Scenario: User guide needs one row
- **WHEN** pages sit under `wiki/user-guide/viewer/` and `wiki/user-guide/toolkit/` and one table row links a page under `wiki/user-guide/`
- **THEN** the checker SHALL NOT report a routing problem for the user guide

#### Scenario: Mention outside a table does not count
- **WHEN** the root `CLAUDE.md` links a page under a topic only in a paragraph or a bullet, or inside a fenced code block
- **THEN** the checker SHALL report the topic as having no routing row

#### Scenario: Pages directly in wiki
- **WHEN** every page sits directly in `wiki/` and there is no topic folder
- **THEN** the checker SHALL NOT report a routing problem

#### Scenario: No root CLAUDE.md
- **WHEN** the repo has no root `CLAUDE.md`
- **THEN** the checker SHALL NOT report a routing problem

#### Scenario: Broken routing link reported once
- **WHEN** a table row links `wiki/contributing/payments/gone.md`, which does not exist, and no other row links the topic
- **THEN** the broken link SHALL be reported once by the `CLAUDE.md` link check, and the topic SHALL count as routed

### Requirement: Routing table owned by the repo
The `CLAUDE.md` routing section SHALL hold, between `jois-init:docs` markers, only its heading and its fixed bullets, one of which asks for one row per topic folder. The routing table SHALL sit directly below the end marker, with no markers of its own. The repo SHALL own the table from its first write, and a re-run SHALL NOT compare it with the template or change its rows. Rows MAY be appended to it by the project, by `/jois-code:archive` and by `/jois-init:contributing`, and `/jois-init:docs` SHALL NOT append, change or remove a row outside its two migrations: the move of a table out of the block, and the wiki migration, which rewrites the links of rows that name a moved page and appends the rows shown in its diff. When a `CLAUDE.md` without markers already holds a `## Where the docs are` heading line outside fenced code, the block SHALL take the place of that line, so the file keeps one such heading. A re-run SHALL NOT remove a second heading that an earlier version left outside the markers.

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

#### Scenario: Rows changed by the wiki migration
- **WHEN** the user accepts a wiki migration that moves a page a routing row links, and its diff adds a row for a new folder
- **THEN** the row's link SHALL name the new path, the new row SHALL be appended in the table's column style, and no other row SHALL change

### Requirement: Re-run moves a routing table out of the block
When a re-run finds a table between the `CLAUDE.md` routing markers, the command SHALL propose, as one diff with one question, a file that keeps every row and every hand-written line. A yes SHALL write it and report `replaced`. A no SHALL leave the file as it is and report `skipped (declined)`.

#### Scenario: Table moved below the block
- **WHEN** the block holds a table with rows the project added and no routing table sits outside the markers
- **THEN** the diff SHALL move the whole table, word for word, to directly below the end marker and leave only the heading and bullets between the markers

#### Scenario: Hand text above the heading kept
- **WHEN** the block holds hand-written lines between the begin marker and the `## Where the docs are` heading
- **THEN** the diff SHALL move those lines, word for word, to directly above the begin marker

#### Scenario: Other hand lines in the block kept above it
- **WHEN** the block holds a hand-written line that the template does not hold, such as a project's own bullet below the heading
- **THEN** the diff SHALL move that line, word for word, to directly above the begin marker, after any hand lines from above the heading, and the question SHALL name it, because a re-run replaces every line between the markers

#### Scenario: Rows merged into the table outside
- **WHEN** a table outside the markers already has a row that links a page under a `wiki/` folder, and the block holds a table too
- **THEN** the diff SHALL append to the outside table each row of the inside table whose links that table lacks, in the outside table's column style, and SHALL remove the inside table

#### Scenario: Migration declined
- **WHEN** the user answers no to the migration
- **THEN** `CLAUDE.md` SHALL be unchanged and the report SHALL show `CLAUDE.md routing: skipped (declined)`

#### Scenario: Declined migration still passes the check
- **WHEN** the migration was declined and every topic folder has a row in the table inside the markers
- **THEN** the shipped checker SHALL report no routing problem

### Requirement: Host read from the origin remote
The command SHALL decide the host from the `origin` remote URL in its `https://`, `ssh://` and `git@host:path` forms. A host of `github.com` SHALL mean GitHub, and a host name containing `gitlab` SHALL mean GitLab. For any other host, or with no `origin`, it SHALL ask the user, naming what it found, and SHALL write only the host-neutral parts when no answer comes. It SHALL report the host before its first question about a write.

#### Scenario: GitHub remote
- **WHEN** `origin` is `git@github.com:example/app.git`
- **THEN** the command SHALL report the host as GitHub and ask no host question

#### Scenario: GitLab remote with a custom domain
- **WHEN** `origin` is `https://gitlab.example.com/team/app.git`
- **THEN** the command SHALL report the host as GitLab

#### Scenario: Unknown host
- **WHEN** `origin` is `https://git.example.com/team/app.git`
- **THEN** the command SHALL ask whether the project is on GitHub or GitLab, naming any `.github/workflows/`, `.gitlab/` or `.gitlab-ci.yml` it found

#### Scenario: No answer to the host question
- **WHEN** the host question gets no answer
- **THEN** the command SHALL write no workflow, publisher, hook or routing block, and SHALL say which parts it skipped

### Requirement: GitLab publisher
On GitLab the command SHALL offer `scripts/publish_wiki.py` and its tests instead of the two workflows. The script SHALL publish `wiki/` to the project's GitLab wiki from the user's machine. It SHALL find the wiki at the `origin` address with `.git` replaced by `.wiki.git`, unless an address is given. It SHALL build and clone only in a temporary folder, and SHALL run the docs checker first and refuse to publish when it fails.

#### Scenario: Publisher offered on GitLab
- **WHEN** the host is GitLab and the user agrees to the publisher
- **THEN** `scripts/publish_wiki.py` and `scripts/tests/test_publish_wiki.py` SHALL exist and no `.github/workflows/` file SHALL be written

#### Scenario: Checker fails
- **WHEN** the docs checker reports a problem
- **THEN** the publisher SHALL print the problems, push nothing and exit with failure

#### Scenario: Build only
- **WHEN** the publisher runs with an output folder and no push
- **THEN** it SHALL write the pages to that folder and SHALL NOT clone or push

#### Scenario: Nothing left in the repo
- **WHEN** a publish finishes or fails
- **THEN** no build or clone folder SHALL remain inside the repo

### Requirement: GitLab page layout
The publisher SHALL keep the folder tree of `wiki/`, because GitLab builds its page tree from folders. It SHALL write `Home.md` as `home.md` and `_Sidebar.md` as `_sidebar.md`. It SHALL remove `.md` from relative link targets and keep their anchors, and SHALL start each relative link in the two navigation pages with `/`. Links inside fenced code and web links SHALL stay as written.

#### Scenario: Nested page kept in its folder
- **WHEN** the publisher builds `wiki/architecture/billing/refunds.md`
- **THEN** the output SHALL hold `architecture/billing/refunds.md`

#### Scenario: Link without the extension
- **WHEN** a page links `../orders/lifecycle.md#states`
- **THEN** the published link SHALL be `../orders/lifecycle#states`

#### Scenario: Sidebar link from the wiki root
- **WHEN** `_Sidebar.md` links `getting-started/overview.md`
- **THEN** `_sidebar.md` SHALL link `/getting-started/overview`

### Requirement: GitLab one-way publish
The publisher SHALL mirror its output into the wiki, deleting wiki pages that are not in the output. It SHALL commit as its own bot name only when something changed, push to the wiki's branch, and name that branch. Before it overwrites, it SHALL print a warning listing wiki commits not made by its bot since its last publish, and SHALL then publish anyway.

#### Scenario: Removed page
- **WHEN** a page is deleted from `wiki/` and the publisher runs
- **THEN** the wiki SHALL no longer hold that page

#### Scenario: Nothing changed
- **WHEN** the wiki already matches the output
- **THEN** the publisher SHALL push no commit and say so

#### Scenario: Web edit present
- **WHEN** someone edited the wiki in the browser after the last publish
- **THEN** the publisher SHALL print a warning naming that commit and then overwrite it

### Requirement: Publish token kept secret
The publisher SHALL read an access token from `WIKI_PUSH_TOKEN` and use it only in the clone and push addresses. Without the token it SHALL use the user's saved git login. The token SHALL NOT appear in any output, error or the clone's saved remote address, and git SHALL NOT wait for a password prompt.

#### Scenario: Failed push with a token
- **WHEN** the push fails while `WIKI_PUSH_TOKEN` is set
- **THEN** the error SHALL show `***` in place of the token

#### Scenario: Access refused
- **WHEN** the host refuses access
- **THEN** the error SHALL say which wiki permissions the token needs

### Requirement: GitLab pre-push docs check
On GitLab the command SHALL offer a git `pre-push` hook in the folder that `git rev-parse --git-path hooks` names, written with LF line endings. The hook SHALL run `scripts/check_docs.py` with a Python of version 3.9 or later and block the push when the check fails. When no such Python or no checker is found, it SHALL block the push and say how to skip the hook.

#### Scenario: Docs drift blocks a push
- **WHEN** the hook is installed and a page links a page that does not exist
- **THEN** `git push` SHALL fail and print the checker's problems

#### Scenario: Clean docs pass
- **WHEN** the hook is installed and the checker passes
- **THEN** `git push` SHALL go ahead

#### Scenario: Checker missing
- **WHEN** a branch has no `scripts/check_docs.py`
- **THEN** the hook SHALL block the push and name `git push --no-verify`

#### Scenario: Checker refused
- **WHEN** the user refused the checker in the same run
- **THEN** the command SHALL skip the hook and say why

### Requirement: Existing hooks kept
The command SHALL NOT replace a `pre-push` hook that holds no `jois-init:docs` markers, and SHALL NOT write a hook when `core.hooksPath` is set. In both cases it SHALL show the line to add by hand and report the hook as `skipped`. A hook that holds the markers SHALL follow the marker rules.

#### Scenario: Foreign hook present
- **WHEN** a `pre-push` hook without markers exists
- **THEN** the command SHALL leave it unchanged, show the line to add and report `pre-push hook: skipped`

#### Scenario: Hooks path set
- **WHEN** `core.hooksPath` is set
- **THEN** the command SHALL write no hook and report `pre-push hook: skipped`

### Requirement: Routing block worded for the host
The `CLAUDE.md` routing block SHALL name the host's wiki. On GitLab it SHALL also say to publish by hand with `python scripts/publish_wiki.py` and that the pre-push hook runs the checker. The routing table below the block SHALL be the same on both hosts.

#### Scenario: GitLab block
- **WHEN** the host is GitLab and the user agrees to the routing section
- **THEN** the block SHALL name the GitLab wiki and `python scripts/publish_wiki.py`, and SHALL NOT name the GitHub wiki

#### Scenario: GitHub block unchanged
- **WHEN** the host is GitHub and the block matches the earlier template
- **THEN** the command SHALL report `CLAUDE.md routing: unchanged`

### Requirement: Host change reported
When the host is GitLab and GitHub parts managed by the command exist, or the reverse, the command SHALL name those parts in its findings and in its last report. It SHALL delete none of them.

#### Scenario: Workflows left from GitHub
- **WHEN** the host is GitLab and `.github/workflows/wiki-publish.yml` holds the markers
- **THEN** the command SHALL say the workflow does not run on GitLab and leave the file in place

### Requirement: Docs standard page
The command SHALL offer a starter page `wiki/Writing-The-Docs.md`, written from the template folder, on every host, an unknown host included. The page SHALL state the page kinds, a Sorting section with the tree of audience, component and layer folders, the sidebar and Home grammar that mirrors it and the routing-row rule, the readability rules, how a page uses `Glossary.md` when it exists, that `/jois-code:archive` adds the backlog lexicon's terms to `Glossary.md` and never changes an entry that exists, and how a page labels what is known, assumed and unchecked. The page SHALL NOT allow a project to group Home another way. A topic SHALL have one user page and one contributor page, not a folder of its own. The page title and the standard text SHALL sit between `jois-init:docs` markers, and a `## This project's conventions` section SHALL sit directly below the end marker with no markers. The command SHALL ask about the page on its own question and SHALL skip it when the checker was refused. The page SHALL pass the shipped checker in a project that has no `Glossary.md`.

#### Scenario: Fresh project
- **WHEN** the command runs in a project with no `wiki/` and the user agrees to the skeleton and the page
- **THEN** `wiki/Writing-The-Docs.md` SHALL exist, linked from the starter `Home.md` and `_Sidebar.md`, and the checker SHALL pass

#### Scenario: Re-run with an edited standard block
- **WHEN** the text between the page's markers differs from the template
- **THEN** the command SHALL show the diff and ask before replacing the block, as for any managed block

#### Scenario: Project conventions kept
- **WHEN** the page's `## This project's conventions` section holds text the project wrote
- **THEN** a re-run SHALL leave that section as it is and SHALL NOT compare it with the template

#### Scenario: Unknown host
- **WHEN** the host is not known and the question got no answer
- **THEN** the command SHALL still offer the page, because it does not depend on the host

#### Scenario: Checker refused
- **WHEN** the user refused the checker
- **THEN** the command SHALL skip the page and say why

#### Scenario: Glossary from the lexicon
- **WHEN** a person reads the page's Glossary section
- **THEN** it says that `/jois-code:archive` adds the lexicon terms a slice's stories use and never changes an entry that exists, so an entry may be edited by hand

#### Scenario: Sorting section
- **WHEN** a person reads the page's Sorting section
- **THEN** it names the four root pages, the `user-guide` and `contributing` folders, the component and layer levels, the folder-name rule, the sidebar and Home grammar and the routing-row rule, and says that a page's folder, its sidebar group and its Home heading always match

#### Scenario: Unsorted wiki keeps the old block
- **WHEN** the wiki is not sorted after the sorting step and the page's managed block differs from the template
- **THEN** the command SHALL NOT offer the new block and SHALL report the page `skipped`

### Requirement: Docs standard linked from an existing Home and sidebar
When `wiki/Home.md` or `wiki/_Sidebar.md` exists and holds no link to `Writing-The-Docs.md`, and the page was written or already exists, the command SHALL offer to append one link to that file, on its own yes/no question for each file, shown as a diff. The page question SHALL say that the link questions follow. The Home link SHALL go after the last link line of the `## About the docs` section when Home has one, and otherwise into a new `## About the docs` section at the end of the file. The sidebar link SHALL go after the last link line of the root block, the links before the first group, directly before the first group line when the root block holds no link, and before the closing comment, or at the end, when the sidebar has neither a link nor a group. The command SHALL change no other line of either file. After a no, the command SHALL say that the checker keeps failing, and on GitLab that the pre-push hook blocks pushes, until the link is added by hand.

#### Scenario: Existing Home without the link
- **WHEN** `wiki/Home.md` exists, has no `## About the docs` heading and does not link the page
- **THEN** the command SHALL ask once and, after a yes, append a `## About the docs` section holding one link line at the end of the file and change nothing else

#### Scenario: Existing Home with an About section
- **WHEN** `wiki/Home.md` has a `## About the docs` heading followed by link lines and another `##` section
- **THEN** the appended link SHALL sit after the last link line of the About section

#### Scenario: Existing Home with a Contributing section
- **WHEN** `wiki/Home.md` has a `## Contributing` heading followed by link lines and no `## About the docs` heading
- **THEN** the link SHALL go into a new `## About the docs` section at the end of the file, not under Contributing, and the Contributing section SHALL be unchanged

#### Scenario: Older starter page with no link
- **WHEN** `wiki/_Sidebar.md` holds only a heading and a closing comment
- **THEN** the appended link SHALL sit before the closing comment

#### Scenario: Link already present
- **WHEN** both files already link `Writing-The-Docs.md`
- **THEN** the command SHALL ask nothing about them

#### Scenario: Sidebar with groups
- **WHEN** `wiki/_Sidebar.md` holds `- [Home](Home.md)` and then a `**User guide**` group
- **THEN** the appended link SHALL sit directly after the Home link and before the group line

#### Scenario: Link declined
- **WHEN** the user answers no to the sidebar link
- **THEN** the sidebar SHALL be unchanged and the command SHALL say the checker keeps failing until the link is added

### Requirement: Starter Home split by audience
The starter `wiki/Home.md` SHALL hold a `## User guide` section, a `## Contributing` section and a `## About the docs` section, in that order, and SHALL link `Writing-The-Docs.md` under About the docs. The starter `wiki/_Sidebar.md` SHALL link `Writing-The-Docs.md` in its root block, followed by a `**User guide**` and a `**Contributing**` group line. Both starter pages SHALL pass the sorting checks.

#### Scenario: Starter Home sections
- **WHEN** the starter `Home.md` is read
- **THEN** it SHALL hold `## User guide`, `## Contributing` and `## About the docs` headings in that order, and the About section SHALL link `Writing-The-Docs.md`

#### Scenario: Starter sidebar groups
- **WHEN** the starter `_Sidebar.md` is read
- **THEN** it SHALL link `Writing-The-Docs.md` before a `**User guide**` line and a `**Contributing**` line

### Requirement: OpenSpec proposal and tasks rules
As part of the same OpenSpec guidance write, the command SHALL offer a `jois-init:docs` block in `rules.proposal` and one in `rules.tasks`. The proposal rule SHALL ask for a "Wiki pages" list at the end of the Impact section, one line per page under `wiki/` that the change adds, modifies or removes, each with `added`, `modified` or `removed` and its path, naming `wiki/_Sidebar.md`, `wiki/Home.md` and `CLAUDE.md` when navigation changes, or `Wiki pages: none` with a short reason. When `wiki/Writing-The-Docs.md` has a Sorting section, the proposal rule SHALL say to place each added page as that section says. The tasks rule SHALL ask that every listed page is covered by a docs task placed in the group whose work changes it, so that every docs task comes before any final test or integration-check task. The docs task SHALL start with `Docs task:`, SHALL name each page with its `added`, `modified` or `removed`, list a new page in `wiki/_Sidebar.md`, give a new folder its sidebar group and its `wiki/Home.md` heading, add a routing row to `CLAUDE.md` for a new folder the routing rule needs, and give a Verify line that runs the docs check `python scripts/check_docs.py`. The rule SHALL call that check the docs check and not a test run. A list of `none` SHALL need no docs task.

#### Scenario: Proposal rule asks for the list
- **WHEN** the proposal block is added
- **THEN** it SHALL name the Impact section, the "Wiki pages" list, the words `added`, `modified` and `removed`, and `Wiki pages: none`

#### Scenario: Proposal rule places pages by the standard
- **WHEN** the proposal block is added
- **THEN** it SHALL name the Sorting section of `wiki/Writing-The-Docs.md` and apply it only when that section exists

#### Scenario: Tasks rule places docs tasks before the final test task
- **WHEN** the tasks block is added
- **THEN** it SHALL say that each docs task sits in the group whose work changes the page and comes before any final test or integration-check task, and SHALL name `python scripts/check_docs.py` as the docs check

#### Scenario: Tasks rule names the folder navigation
- **WHEN** the tasks block is added
- **THEN** it SHALL say that a new folder gets its sidebar group, its Home heading and, where the routing rule needs one, its routing row

#### Scenario: Project's own tasks rule kept
- **WHEN** `rules.tasks` already holds an entry outside any marker block, such as a final test task
- **THEN** the command SHALL keep it as it is and add the block after it

### Requirement: OpenSpec apply guidance for docs tasks
As part of the same OpenSpec guidance write, the command SHALL offer a `jois-init:docs` block in `operations.apply.guidance`, beside the `jois-init:opsx` block and without touching it. The block SHALL say how a docs task writes a page: a change to a design that a wiki page holding `archive:` blocks (a `design.md`, a contributor page or a flat topic page) records edits that page's `## Current design` section, adding the section under the page title on a `design.md`, after the reference tables on a contributor page, or before the first block on a flat page, when it is missing, edits a row in place and keeps its key at the start of the Source cell, never deletes a row but marks it `Superseded by ...` instead, and never edits a slice's marked `archive:` block or a `## Sources` row. It SHALL also say, when `wiki/Writing-The-Docs.md` exists, to write and edit wiki pages as that page says. The block SHALL also say that a docs task's Verify line runs the docs check in the docs task's own group, and that the docs check is not a test run, so the rule to run no test between groups does not stop it.

#### Scenario: Apply guidance names the current design section
- **WHEN** the apply block is added
- **THEN** it SHALL name `## Current design` and say that slice blocks and `## Sources` rows are not edited

#### Scenario: Apply guidance names the contributor page
- **WHEN** the apply block is added
- **THEN** it SHALL name the contributor page beside `design.md` and the flat topic page as a page that holds `archive:` blocks

#### Scenario: Apply guidance points to the docs standard
- **WHEN** the apply block is added
- **THEN** it SHALL name `wiki/Writing-The-Docs.md` and say to follow it only when the page exists

#### Scenario: Apply guidance allows the docs check
- **WHEN** the apply block is added
- **THEN** it SHALL name `python scripts/check_docs.py` and say the docs check is not a test run

### Requirement: OpenSpec guidance written as one write
The command SHALL offer the four OpenSpec blocks (proposal rules, tasks rules, apply guidance, archive guidance) as one write, with one diff and one question, because the archive check needs the planning rules. The four blocks count as one write under the rule that each write is asked on its own, because they are one file and one setting. It SHALL identify each block by the list that holds it, because all four share the same marker text. It SHALL create the top-level `rules:` key and its lists when missing, counting only an uncommented key, and put `rules:` before `operations:`. It SHALL append each block at the end of its list, after the project's own entries. It SHALL skip and report a list that is not a block list (flow style or a scalar) instead of rewriting it. When the YAML no longer parses after the write, it SHALL restore the file and report. The `OpenSpec guidance` report field SHALL be `replaced` when any of the four blocks was replaced, and otherwise `added` or `unchanged`.

#### Scenario: Fresh config
- **WHEN** `openspec/config.yaml` has no `rules:` key and the user agrees
- **THEN** the file SHALL hold `rules.proposal` and `rules.tasks` before `operations:`, each block between its own markers once, and the apply and archive blocks once each in their lists

#### Scenario: Re-run on an older setup
- **WHEN** the file holds only the older archive block and the user agrees
- **THEN** the archive block SHALL be replaced, the three other blocks added, and the report SHALL show `OpenSpec guidance: replaced`

#### Scenario: Second run unchanged
- **WHEN** the command runs again and all four blocks match their templates
- **THEN** the report SHALL show `OpenSpec guidance: unchanged` and the file SHALL be unchanged

### Requirement: Hand-written docs guidance handled
After a yes to the OpenSpec guidance write, the command SHALL look for entries outside every marker block that name `wiki/`. In `operations.archive.guidance` it SHALL show each one and offer to remove it on its own yes/no question, because a hand line that tells the archiver to update pages contradicts the check. After a no to that write it SHALL ask no removal question. A no to the removal SHALL keep the line, and the command SHALL say it may repeat or contradict the managed lines. In `rules.proposal` and `rules.tasks` it SHALL only name such entries and never change them. It SHALL never look inside a `jois-init:opsx` block.

#### Scenario: Hand-written archive line
- **WHEN** `operations.archive.guidance` holds a hand-written entry outside the markers that names `wiki/`
- **THEN** the command SHALL show it and ask, on its own question, whether to remove it, and SHALL keep it after a no

#### Scenario: Hand-written rules entry
- **WHEN** `rules.tasks` holds a hand-written entry that names `wiki/`
- **THEN** the command SHALL name it in its findings and SHALL NOT change it

### Requirement: Legacy pull request checklist line offered for removal
On a re-run, when the host's PR template (`.github/pull_request_template.md` on GitHub, `.gitlab/merge_request_templates/Default.md` on GitLab) holds a `jois-init:docs` block, the command SHALL show its removal as a diff and ask on its own yes/no question. A yes SHALL remove the lines from the begin marker to the end marker, and SHALL delete the file when only blank lines remain. A no SHALL leave the file as it is.

#### Scenario: Removal accepted
- **WHEN** `.github/pull_request_template.md` holds the old checklist block and other text, and the user answers yes
- **THEN** the block's lines SHALL be gone and every other line SHALL be unchanged

#### Scenario: File held only the block
- **WHEN** `.gitlab/merge_request_templates/Default.md` holds only the old checklist block on GitLab and the user answers yes
- **THEN** the file SHALL be deleted

#### Scenario: Removal declined
- **WHEN** the user answers no to the removal
- **THEN** the file SHALL be unchanged and the report SHALL show `PR line: kept (legacy)`

#### Scenario: No old block
- **WHEN** the host's PR template holds no `jois-init:docs` block, or does not exist
- **THEN** the command SHALL ask no PR template question and the report SHALL hold no `PR line` field

### Requirement: Contributor pages command named in the report
After the one-line report, when `wiki/` holds no `contributing` folder in any letter case, the command SHALL name `/jois-init:contributing` in one line as the way to draft the setup, testing and repository-layout pages. The command SHALL NOT draft those pages itself.

#### Scenario: No contributor folder
- **WHEN** the command finishes in a project whose `wiki/` has no `contributing` folder
- **THEN** the line after the report SHALL name `/jois-init:contributing`

#### Scenario: Contributor folder exists
- **WHEN** `wiki/contributing/` exists
- **THEN** the command SHALL NOT name `/jois-init:contributing`

### Requirement: Pages sorted by audience, component and layer
The docs standard SHALL place every page in a tree of audience, then component, then layer. Only `Home.md`, `_Sidebar.md`, `Glossary.md` and `Writing-The-Docs.md` SHALL sit directly in `wiki/`. A folder directly under `wiki/` SHALL be `user-guide` or `contributing`. No page SHALL sit deeper than three folders. Every folder name SHALL be lowercase words joined by `-`. Page file names SHALL NOT be constrained.

#### Scenario: Sorted tree passes
- **WHEN** the wiki holds `user-guide/viewer/Viewer-Guide.md`, `contributing/setup.md` and `contributing/viewer/shared/Logic-Layer.md`, each in its sidebar group and Home section
- **THEN** the checker SHALL report no sorting problem

#### Scenario: Page at the root
- **WHEN** `wiki/Workflow.md` exists
- **THEN** the checker SHALL fail, name the page and say that only the four root pages may sit directly in `wiki/`

#### Scenario: Folder that is not an audience
- **WHEN** `wiki/viewer/Viewer-Guide.md` exists
- **THEN** the checker SHALL fail and name the folder `viewer` as not an audience folder

#### Scenario: Page four folders deep
- **WHEN** `wiki/contributing/viewer/shared/ids/Renumber.md` exists
- **THEN** the checker SHALL fail and name the page as deeper than three folders

#### Scenario: Folder name not lowercase
- **WHEN** `wiki/contributing/Backend/Data-Layer.md` exists
- **THEN** the checker SHALL fail and name the folder `Backend`

#### Scenario: Only one audience
- **WHEN** every page sits under `wiki/user-guide/` and the project has no `contributing/` folder
- **THEN** the checker SHALL report no sorting problem for the missing folder

### Requirement: Sidebar groups mirror the folders
The checker SHALL read `_Sidebar.md` as links before the first group (the root block, holding only root pages and `Home.md`), then groups. A bold line alone is a level-1 group. A bullet with no link is a deeper group, its depth set by indentation under its parent. A group's label SHALL match its folder's name, with `-` read as a space and letter case ignored. Each page SHALL be linked in the group of its own folder, before that group's subgroups, and each folder SHALL appear as one group.

#### Scenario: Page in the wrong group
- **WHEN** `contributing/setup.md` is linked under the `**User guide**` group
- **THEN** the checker SHALL fail and name the sidebar line, the page and the group it belongs in

#### Scenario: Group label differs from its folder
- **WHEN** the level-1 group for `contributing/` is written `**Contributor docs**`
- **THEN** the checker SHALL fail and name the label and the folder `contributing`

#### Scenario: Folder split into two groups
- **WHEN** the sidebar has two `- Viewer` groups under `**Contributing**`
- **THEN** the checker SHALL fail and name the second group's line

#### Scenario: Page after a subgroup
- **WHEN** a page directly in `contributing/` is linked after the `- Viewer` subgroup of `**Contributing**`
- **THEN** the checker SHALL fail and name the line

#### Scenario: Root page inside a group
- **WHEN** `Writing-The-Docs.md` is linked under `**Contributing**`
- **THEN** the checker SHALL fail and say that root pages belong in the block before the first group

#### Scenario: Four-space indentation
- **WHEN** the sidebar indents subgroups by four spaces and is otherwise sorted
- **THEN** the checker SHALL report no sorting problem

#### Scenario: Title line ignored
- **WHEN** the sidebar starts with a `# Contents` line
- **THEN** the checker SHALL ignore that line

### Requirement: Home sections mirror the sidebar
The checker SHALL read `Home.md`'s `##`, `###` and `####` headings as the three folder levels, each label matching its folder as in the sidebar. A list line whose first link is a wiki page is a link item, and each SHALL sit under the heading of its page's folder. A `##` heading that matches no folder MAY hold only root pages. Folder sections and the pages in each SHALL come in the sidebar's order. Text before the first `##` heading is free.

#### Scenario: Link item under the wrong heading
- **WHEN** `## User guide` holds a link item to `contributing/testing.md`
- **THEN** the checker SHALL fail and name the Home line, the page and the heading it belongs under

#### Scenario: Order differs from the sidebar
- **WHEN** the sidebar lists `**User guide**` before `**Contributing**` and Home has `## Contributing` before `## User guide`
- **THEN** the checker SHALL fail and name the first Home heading out of order

#### Scenario: About section with root pages
- **WHEN** Home ends with `## About the docs` holding a link item to `Writing-The-Docs.md`
- **THEN** the checker SHALL report no sorting problem for that section

#### Scenario: Folder page under a non-folder heading
- **WHEN** `## About the docs` holds a link item to `contributing/setup.md`
- **THEN** the checker SHALL fail and name the line

#### Scenario: Prose link in a section
- **WHEN** a paragraph under `## Contributing` links `Writing-The-Docs.md`
- **THEN** the checker SHALL NOT report it as a placement problem

#### Scenario: Empty section
- **WHEN** Home has a `## User guide` heading with no link item and the wiki has no `user-guide/` folder
- **THEN** the checker SHALL report no sorting problem for it

### Requirement: Sorting checked read-only before any write
After its findings and before the checker step, the command SHALL run the template's checker read-only against the project, printing only sorting problems. A wiki with none, or a project with no wiki page outside the root pages, SHALL count as sorted, and the command SHALL report `wiki sort: unchanged` and ask nothing about sorting. The command's `allowed-tools` SHALL permit that run.

#### Scenario: Already sorted
- **WHEN** the project's wiki already follows the tree, the sidebar and Home rules
- **THEN** the command SHALL offer no migration and SHALL offer the checker as before

#### Scenario: Fresh project
- **WHEN** the project has no `wiki/`
- **THEN** the command SHALL offer no migration and SHALL write the sorted starter pages when the user agrees

#### Scenario: Nothing written by the check
- **WHEN** the read-only sorting run finds problems
- **THEN** `git status` SHALL be unchanged after it

### Requirement: Unsorted wiki migrated on one question
When the wiki is not sorted, the command SHALL draft a move map that puts each unsorted page in a sorted place, show it as a table of old and new paths together with the full diff of every file the migration changes, and ask one yes/no question. A yes SHALL apply exactly the diff shown and then confirm with the read-only sorting run. A no SHALL change nothing.

#### Scenario: Migration accepted
- **WHEN** the user answers yes to the migration of an unsorted wiki
- **THEN** the pages SHALL sit at their new paths, every link to them SHALL resolve, and the read-only sorting run SHALL report no problem

#### Scenario: Migration declined
- **WHEN** the user answers no
- **THEN** no file SHALL change and the report SHALL show `wiki sort: skipped (declined)`

#### Scenario: Shown diff equals the write
- **WHEN** the user answers yes
- **THEN** the files written SHALL equal the diff shown before the question

### Requirement: Migration script
The template folder SHALL ship a migration script in a `migrate/` folder that is never copied into a project. Given a move map on standard input, it SHALL print the moves and a diff without writing, and with `--apply` SHALL make them. It SHALL refuse a map that leaves a page unsorted, targets an unsorted place or maps two pages to one path. It SHALL use the standard library only.

#### Scenario: Dry run writes nothing
- **WHEN** the script runs without `--apply`
- **THEN** it SHALL print each move and a unified diff and SHALL change no file

#### Scenario: Invalid map refused
- **WHEN** the map leaves `wiki/Workflow.md` at the root
- **THEN** the script SHALL exit non-zero, name the page and change no file

#### Scenario: Moves keep history
- **WHEN** the script applies the map in a git repository and the page is tracked
- **THEN** it SHALL move the page with `git mv`

### Requirement: Migration rewrites every link to a moved page
With `--apply` the migration script SHALL rewrite every relative link to a moved page, and every link of a moved page to another page, in every page under `wiki/`. It SHALL rewrite every link and every inline-code path that names a moved page in every other tracked markdown file, each `CLAUDE.md` and `README.md` included. Anchors SHALL be kept.

#### Scenario: Link from an unmoved page
- **WHEN** `wiki/Glossary.md` links `viewer/Viewer-Guide.md#setup` and that page moves to `user-guide/viewer/Viewer-Guide.md`
- **THEN** the link SHALL become `user-guide/viewer/Viewer-Guide.md#setup`

#### Scenario: Routing row and inline path in CLAUDE.md
- **WHEN** the root `CLAUDE.md` links `wiki/Workflow.md` in a table row and names `` `wiki/Workflow.md` `` in a bullet, and the page moves to `contributing/workflow.md`
- **THEN** both SHALL name `wiki/contributing/workflow.md`

#### Scenario: Link from a moved page
- **WHEN** `wiki/viewer/User-Flows.md` links `../Workflow.md` and both pages move
- **THEN** the link SHALL resolve to the moved `Workflow.md` from the moved `User-Flows.md`

#### Scenario: Stale folder path warned
- **WHEN** the root `CLAUDE.md` names `` `wiki/viewer/` `` in inline code and the moves leave no `wiki/viewer/` folder
- **THEN** the dry run and `--apply` SHALL print a warning naming the file, the line and the path, and SHALL NOT rewrite it, because a folder can split across audiences and has no single new path

### Requirement: Migration rebuilds Home and the sidebar
With `--apply` the migration script SHALL rewrite `_Sidebar.md` and `Home.md` to the sorted grammar. Each sidebar link SHALL keep its old title, in its old sidebar order. Home SHALL keep its text before the first `##` heading and each link item's line, purpose included. A non-link line of an old Home section SHALL go to the section of the folder that received most of that section's pages, so no text is lost. Routing rows given in the input SHALL be appended to the routing table.

#### Scenario: Purpose kept
- **WHEN** Home has `- [Setup](contributing/setup.md): install and run` and the page does not move
- **THEN** the line SHALL appear unchanged under `## Contributing`

#### Scenario: Prose kept
- **WHEN** an old Home section holds a paragraph and three link items whose pages move to `contributing/viewer/`
- **THEN** the paragraph SHALL appear in the `### Viewer` section under `## Contributing`

#### Scenario: Root pages in their own places
- **WHEN** the migrated wiki holds `Writing-The-Docs.md`
- **THEN** the sidebar SHALL link it in its root block and Home SHALL link it under `## About the docs`

#### Scenario: Rebuilt files pass
- **WHEN** the script applies a valid map
- **THEN** the read-only sorting run SHALL report no sidebar or Home problem

### Requirement: Sorting-dependent parts wait for a sorted wiki
When the wiki is not sorted after the sorting step, the command SHALL NOT offer the checker and its test, the docs standard block or the `CLAUDE.md` routing block. It SHALL report each as `skipped` with the reason that the wiki is not sorted, and SHALL keep the project's existing checker. It SHALL still offer the builder, the workflows, the publisher, the hook and the OpenSpec blocks.

#### Scenario: Checker kept after a declined migration
- **WHEN** the user declines the migration and the project has the old `scripts/check_docs.py`
- **THEN** that file SHALL be unchanged, the report SHALL show `checker: skipped`, and the follow-up lines SHALL say the wiki is not sorted

#### Scenario: Pushes not blocked
- **WHEN** the host is GitLab, the user declines the migration and the old checker passed before the run
- **THEN** the old checker SHALL still pass after the run

#### Scenario: Builder still offered
- **WHEN** the user declines the migration and `scripts/build_wiki.py` differs from its template
- **THEN** the command SHALL still ask about replacing the builder

### Requirement: Setup note after a migration
After a migration, the command SHALL say that every moved page gets a new published wiki name at the next publish, so links to the old published pages from outside the repo break.

#### Scenario: Note stated
- **WHEN** the migration was applied
- **THEN** the command SHALL state the note before its report

### Requirement: Sorting checks follow the docs standard's declaration
A full run of the template checker SHALL apply the tree, sidebar, Home and topic-folder routing checks only when `wiki/Writing-The-Docs.md` exists and holds a `##` heading whose text starts with `Sorting`, matched in any letter case. Without that heading a full run SHALL check one routing row per folder directly under `wiki/` and no sorting rule. A run with `--only sorting` SHALL apply the sorting checks whatever the standard page says.

#### Scenario: Flat wiki without the Sorting section
- **WHEN** a wiki holds `Future-Releases.md` at its root and no `wiki/Writing-The-Docs.md`
- **THEN** a full run SHALL report no sorting problem and pass when its other checks pass

#### Scenario: Declared wiki is checked in full
- **WHEN** `wiki/Writing-The-Docs.md` has `## Sorting the pages` and a page sits at the root of `wiki/`
- **THEN** a full run SHALL report the page as a sorting problem

#### Scenario: Old routing rule without the declaration
- **WHEN** the wiki is not declared sorted and holds `wiki/payments/overview.md` with no routing row for `wiki/payments/`
- **THEN** a full run SHALL report that `payments` has no routing row

#### Scenario: Detector stays strict
- **WHEN** a flat wiki without the Sorting section is checked with `--only sorting`
- **THEN** the run SHALL report its sorting problems and exit 1
