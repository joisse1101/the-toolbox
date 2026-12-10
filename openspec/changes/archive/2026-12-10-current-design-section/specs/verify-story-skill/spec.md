# Spec Delta

## MODIFIED Requirements

### Requirement: Verify finds silent contradictions with the wiki
Verify SHALL report a statement of the slice that a wiki page contradicts when no row of the slice's `Changes to existing specs` section records the change. On a wiki page that holds `archive:` blocks (a `design.md` or a flat topic page) it SHALL compare the slice's decisions with the `## Current design` section first, because a slice block is history and may be out of date.

#### Scenario: Silent contradiction
- **WHEN** the slice says a user has many roles and a wiki page says one, with no row recording the change
- **THEN** verify reports a contradiction naming the wiki page and the line that decides it, and tells the user to answer it with a story or a spec-change row

#### Scenario: Current design decides
- **WHEN** a slice block names framework A, the page's `## Current design` names framework B, and the slice assumes framework B
- **THEN** verify reports no contradiction for that decision
