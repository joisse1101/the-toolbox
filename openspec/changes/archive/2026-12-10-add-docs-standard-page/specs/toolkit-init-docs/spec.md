# Spec Delta

## ADDED Requirements

### Requirement: Docs standard page
The command SHALL offer a starter page `wiki/Writing-The-Docs.md`, written from the template folder, on every host, an unknown host included. The page SHALL state the page kinds, the two audience sections of `wiki/Home.md` (using and contributing), the readability rules, how a page uses `Glossary.md` when it exists, and how a page labels what is known, assumed and unchecked. The page title and the standard text SHALL sit between `jois-init:docs` markers, and a `## This project's conventions` section SHALL sit directly below the end marker with no markers. The command SHALL ask about the page on its own question and SHALL skip it when the checker was refused. The page SHALL pass the shipped checker in a project that has no `Glossary.md`.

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

### Requirement: Docs standard linked from an existing Home and sidebar
When `wiki/Home.md` or `wiki/_Sidebar.md` exists and holds no link to `Writing-The-Docs.md`, and the page was written or already exists, the command SHALL offer to append one link to that file, on its own yes/no question for each file, shown as a diff. The page question SHALL say that the link questions follow. The Home link SHALL go after the last link line of the `## Contributing` section when Home has a `##` heading whose text starts with `Contributing` (in any letter case), and otherwise after the last link line of the file. A Contributing section with no link line SHALL get the link directly under its heading, and a file with no link line SHALL get it before its closing comment, or at its end. The sidebar link SHALL be a top-level link after the last link line of the file. The command SHALL change no other line of either file. After a no, the command SHALL say that the checker keeps failing, and on GitLab that the pre-push hook blocks pushes, until the link is added by hand.

#### Scenario: Existing Home without the link
- **WHEN** `wiki/Home.md` exists, has no `## Contributing` heading and does not link the page
- **THEN** the command SHALL ask once and, after a yes, append one link line after the last link line of the file and change nothing else

#### Scenario: Existing Home with a Contributing section
- **WHEN** `wiki/Home.md` has a `## Contributing` heading followed by link lines and another `##` section
- **THEN** the appended link SHALL sit after the last link line of the Contributing section

#### Scenario: Link already present
- **WHEN** both files already link `Writing-The-Docs.md`
- **THEN** the command SHALL ask nothing about them

#### Scenario: Older starter page with no link
- **WHEN** `wiki/_Sidebar.md` holds only a heading and a closing comment
- **THEN** the appended link SHALL sit before the closing comment

#### Scenario: Link declined
- **WHEN** the user answers no to the sidebar link
- **THEN** the sidebar SHALL be unchanged and the command SHALL say the checker keeps failing until the link is added

### Requirement: Starter Home split by audience
The starter `wiki/Home.md` SHALL hold a `## Using` section and a `## Contributing` section, and SHALL link `Writing-The-Docs.md` under Contributing. The starter `wiki/_Sidebar.md` SHALL link `Writing-The-Docs.md`.

#### Scenario: Starter Home sections
- **WHEN** the starter `Home.md` is read
- **THEN** it SHALL hold a `## Using` and a `## Contributing` heading, and the Contributing section SHALL link `Writing-The-Docs.md`

## MODIFIED Requirements

### Requirement: Re-run replaces in place
Everything the command manages SHALL sit between `jois-init:docs` begin and end marker comments in the file's own comment syntax, except the starter wiki pages `wiki/Home.md` and `wiki/_Sidebar.md`, the `CLAUDE.md` routing table and the `## This project's conventions` section of `wiki/Writing-The-Docs.md`, which carry no markers because the repo owns them. A re-run SHALL replace the content between the markers in place and SHALL NOT add a second copy. When the content between the markers differs from the template, ignoring line endings, the command SHALL show the diff and ask before replacing it, and SHALL leave the block as it is after a no. A re-run SHALL NOT change an existing starter wiki page, except to append the link to the docs standard page after its own yes.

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
- **WHEN** the command runs again in a repo whose `wiki/Home.md` and `wiki/_Sidebar.md` were edited and already link `Writing-The-Docs.md`
- **THEN** both files SHALL be unchanged and the command SHALL NOT ask about them

#### Scenario: Old script block replaced
- **WHEN** an installed script holds the generator from an earlier version between its markers
- **THEN** the command SHALL show the diff against the current template and ask before replacing the block

### Requirement: One-line report
The command SHALL end with a one-line report, in the style of `jois-init:opsx`, stating what was added, replaced, unchanged or skipped. The report SHALL start with the host. On GitHub it SHALL hold a `workflows` field. On GitLab it SHALL hold `publisher` and `pre-push hook` fields and no `workflows` field. On every host it SHALL end with a `docs standard` field for `wiki/Writing-The-Docs.md` and its two link appends.

#### Scenario: Report after a full setup
- **WHEN** the command finishes a setup in which the user agreed to every write
- **THEN** the last line SHALL list each part (checker, builder, workflows, PR line, `CLAUDE.md` routing, OpenSpec guidance, docs standard) as added, replaced, unchanged or skipped

#### Scenario: Report on GitLab
- **WHEN** the command finishes on GitLab
- **THEN** the last line SHALL start with `host: gitlab` and hold `publisher` and `pre-push hook` fields and no `workflows` field

#### Scenario: Report on an unknown host
- **WHEN** the host is not known and the user agreed to the page
- **THEN** the last line SHALL start with `host: unknown` and show `docs standard: added`

### Requirement: OpenSpec archive guidance
When the project has an `openspec/config.yaml`, the command SHALL offer archive guidance between `jois-init:docs` markers. The guidance SHALL tell the archiver to update the affected page in `wiki/` first, to list each new page in `wiki/_Sidebar.md`, to link a new topic folder from `wiki/Home.md` and give it a row in the `CLAUDE.md` routing table, and then to run the checker and fix every problem it reports. It SHALL also tell the archiver that a change to a design that a wiki page holding `archive:` blocks (a `design.md` or a flat topic page) records edits that page's `## Current design` section, adding the section under the page title on a `design.md` or before the first block on a flat page when it is missing, edits a row in place and keeps its key at the start of the Source cell, never deletes a row but marks it `Superseded by ...` instead, and never edits a slice's marked `archive:` block or a `## Sources` row. It SHALL also tell the archiver, when `wiki/Writing-The-Docs.md` exists, to write and edit wiki pages as that page says. It SHALL NOT touch the guidance managed by `jois-init:opsx`.

#### Scenario: Both commands managed
- **WHEN** `openspec/config.yaml` holds `jois-init:opsx` blocks and the user agrees
- **THEN** the new block SHALL sit between its own markers and the `jois-init:opsx` blocks SHALL be unchanged

#### Scenario: Guidance names the navigation edits
- **WHEN** the guidance block is added
- **THEN** it SHALL name `wiki/_Sidebar.md`, `wiki/Home.md`, the routing table in `CLAUDE.md` and `python scripts/check_docs.py`

#### Scenario: Guidance names the current design section
- **WHEN** the guidance block is added
- **THEN** it SHALL name `## Current design` and say that slice blocks and `## Sources` rows are not edited

#### Scenario: Guidance points to the docs standard
- **WHEN** the guidance block is added
- **THEN** it SHALL name `wiki/Writing-The-Docs.md` and say to follow it only when the page exists

### Requirement: Starter wiki pages
The command SHALL ship a starter `wiki/Home.md` and a starter `wiki/_Sidebar.md` as template files with no markers and no generated block. It SHALL write each only when it is missing and SHALL state that the repo edits them by hand. The starter wiki SHALL be flat, with the pages directly in `wiki/`. The starter files, together with the starter `wiki/Writing-The-Docs.md`, SHALL pass the shipped checker without edits. The routing table in the `CLAUDE.md` starter SHALL link only pages the starter wiki holds.

#### Scenario: Starter passes the checker
- **WHEN** the command writes the starter pages and the docs standard page in a repo with no `wiki/` and the checker runs
- **THEN** the checker SHALL print its one-line pass

#### Scenario: Existing Home kept
- **WHEN** `wiki/Home.md` already exists and `wiki/_Sidebar.md` does not
- **THEN** the command SHALL write only `wiki/_Sidebar.md` and leave `Home.md` unchanged apart from the link append it asks about
