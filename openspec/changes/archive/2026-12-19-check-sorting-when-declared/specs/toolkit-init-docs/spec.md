## ADDED Requirements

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
