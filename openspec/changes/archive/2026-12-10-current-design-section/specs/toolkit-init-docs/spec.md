# Spec Delta

## MODIFIED Requirements

### Requirement: OpenSpec archive guidance
When the project has an `openspec/config.yaml`, the command SHALL offer archive guidance between `jois-init:docs` markers. The guidance SHALL tell the archiver to update the affected page in `wiki/` first, to list each new page in `wiki/_Sidebar.md`, to link a new topic folder from `wiki/Home.md` and give it a row in the `CLAUDE.md` routing table, and then to run the checker and fix every problem it reports. It SHALL also tell the archiver that a change to a design that a wiki page holding `archive:` blocks (a `design.md` or a flat topic page) records edits that page's `## Current design` section, adding the section under the page title on a `design.md` or before the first block on a flat page when it is missing, edits a row in place and keeps its key at the start of the Source cell, never deletes a row but marks it `Superseded by ...` instead, and never edits a slice's marked `archive:` block or a `## Sources` row. It SHALL NOT touch the guidance managed by `jois-init:opsx`.

#### Scenario: Both commands managed
- **WHEN** `openspec/config.yaml` holds `jois-init:opsx` blocks and the user agrees
- **THEN** the new block SHALL sit between its own markers and the `jois-init:opsx` blocks SHALL be unchanged

#### Scenario: Guidance names the navigation edits
- **WHEN** the guidance block is added
- **THEN** it SHALL name `wiki/_Sidebar.md`, `wiki/Home.md`, the routing table in `CLAUDE.md` and `python scripts/check_docs.py`

#### Scenario: Guidance names the current design section
- **WHEN** the guidance block is added
- **THEN** it SHALL name `## Current design` and say that slice blocks and `## Sources` rows are not edited
