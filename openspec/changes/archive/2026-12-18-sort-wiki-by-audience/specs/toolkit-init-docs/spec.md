## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Nested docs layout
The command SHALL set up the docs under `wiki/` at the repo root as pages in the tree of audience, component and layer folders that the docs standard describes, with a hand-written `Home.md` and a hand-written `_Sidebar.md` at the top of `wiki/`. It SHALL NOT create a `docs/wiki/` folder. The flat pages for the GitHub wiki SHALL be built only in a temporary folder, never in the repo.

#### Scenario: Fresh repo
- **WHEN** the command runs in a repo with no `wiki/` and the user agrees to the skeleton
- **THEN** `wiki/Home.md` and `wiki/_Sidebar.md` SHALL exist and no `docs/wiki/` folder SHALL be created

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
