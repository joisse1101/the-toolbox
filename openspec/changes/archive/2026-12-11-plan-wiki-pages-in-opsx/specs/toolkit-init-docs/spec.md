## MODIFIED Requirements

### Requirement: OpenSpec archive guidance
When the project has an `openspec/config.yaml`, the command SHALL offer archive guidance between `jois-init:docs` markers in `operations.archive.guidance`, as part of the OpenSpec guidance write. The guidance SHALL tell the archiver to check, before archiving, that the docs work the change planned is done, and not to do that work itself: each page of the proposal's "Wiki pages" list exists when it is listed as `added` and is gone when it is listed as `removed`, every task in `tasks.md` that starts with `Docs task:` is ticked, and `python scripts/check_docs.py` passes. A page listed as `modified` that the archiver cannot confirm as changed SHALL be reported as a warning, not as a failure. When a check fails, the guidance SHALL tell the archiver to name what is missing, archive nothing and say to add or finish a docs task and run apply again. A proposal whose list says `Wiki pages: none` SHALL get the docs check only. A change whose proposal has no "Wiki pages" heading or line was planned before these rules, and the guidance SHALL tell the archiver to update the affected page in `wiki/` for it as before: list each new page in `wiki/_Sidebar.md`, link a new topic folder from `wiki/Home.md` and give it a row in the `CLAUDE.md` routing table, follow the apply guidance for how to write the page (the `## Current design` rule, and `wiki/Writing-The-Docs.md` when it exists), then run the checker and fix every problem it reports. It SHALL NOT touch the guidance managed by `jois-init:opsx`.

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

## ADDED Requirements

### Requirement: OpenSpec proposal and tasks rules
As part of the same OpenSpec guidance write, the command SHALL offer a `jois-init:docs` block in `rules.proposal` and one in `rules.tasks`. The proposal rule SHALL ask for a "Wiki pages" list at the end of the Impact section, one line per page under `wiki/` that the change adds, modifies or removes, each with `added`, `modified` or `removed` and its path, naming `wiki/_Sidebar.md`, `wiki/Home.md` and `CLAUDE.md` when navigation changes, or `Wiki pages: none` with a short reason. The tasks rule SHALL ask that every listed page is covered by a docs task placed in the group whose work changes it, so that every docs task comes before any final test or integration-check task. The docs task SHALL start with `Docs task:`, SHALL name each page with its `added`, `modified` or `removed`, list a new page in `wiki/_Sidebar.md`, link a new topic folder from `wiki/Home.md`, add its row to the routing table in `CLAUDE.md`, and give a Verify line that runs the docs check `python scripts/check_docs.py`. The rule SHALL call that check the docs check and not a test run. A list of `none` SHALL need no docs task.

#### Scenario: Proposal rule asks for the list
- **WHEN** the proposal block is added
- **THEN** it SHALL name the Impact section, the "Wiki pages" list, the words `added`, `modified` and `removed`, and `Wiki pages: none`

#### Scenario: Tasks rule places docs tasks before the final test task
- **WHEN** the tasks block is added
- **THEN** it SHALL say that each docs task sits in the group whose work changes the page and comes before any final test or integration-check task, and SHALL name `python scripts/check_docs.py` as the docs check

#### Scenario: Project's own tasks rule kept
- **WHEN** `rules.tasks` already holds an entry outside any marker block, such as a final test task
- **THEN** the command SHALL keep it as it is and add the block after it

### Requirement: OpenSpec apply guidance for docs tasks
As part of the same OpenSpec guidance write, the command SHALL offer a `jois-init:docs` block in `operations.apply.guidance`, beside the `jois-init:opsx` block and without touching it. The block SHALL say how a docs task writes a page: a change to a design that a wiki page holding `archive:` blocks (a `design.md` or a flat topic page) records edits that page's `## Current design` section, adding the section under the page title on a `design.md` or before the first block on a flat page when it is missing, edits a row in place and keeps its key at the start of the Source cell, never deletes a row but marks it `Superseded by ...` instead, and never edits a slice's marked `archive:` block or a `## Sources` row. It SHALL also say, when `wiki/Writing-The-Docs.md` exists, to write and edit wiki pages as that page says. The block SHALL also say that a docs task's Verify line runs the docs check in the docs task's own group, and that the docs check is not a test run, so the rule to run no test between groups does not stop it.

#### Scenario: Apply guidance names the current design section
- **WHEN** the apply block is added
- **THEN** it SHALL name `## Current design` and say that slice blocks and `## Sources` rows are not edited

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
