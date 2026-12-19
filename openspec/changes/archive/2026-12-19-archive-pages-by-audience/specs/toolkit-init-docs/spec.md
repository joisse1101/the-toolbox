## MODIFIED Requirements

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
