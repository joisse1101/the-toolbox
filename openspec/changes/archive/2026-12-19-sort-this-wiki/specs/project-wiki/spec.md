## ADDED Requirements

### Requirement: The wiki is sorted by audience, component and layer
The repo's `wiki/` SHALL follow the Sorting section of `wiki/Writing-The-Docs.md`: the root holds only Home, `_Sidebar`, Glossary and Writing-The-Docs, every other page sits in `wiki/user-guide/` or `wiki/contributing/`, then in its component folder (`viewer` or `toolkit`) when it belongs to one, then in its layer folder when it has one. `python scripts/check_docs.py --only sorting` SHALL print `sorting check passed`.

#### Scenario: A toolkit user page
- **WHEN** a page tells a toolkit user how to install it or which command to run, such as the Install page
- **THEN** it SHALL sit in `wiki/user-guide/toolkit/`

#### Scenario: A viewer architecture page
- **WHEN** a page explains how the viewer is built, such as the Logic Layer page
- **THEN** it SHALL sit in `wiki/contributing/viewer/architecture/`

#### Scenario: A repo-wide contributor page
- **WHEN** a page covers the whole repo for a contributor, such as Workflow or Setup
- **THEN** it SHALL sit directly in `wiki/contributing/`

## MODIFIED Requirements

### Requirement: CLAUDE.md routes to the wiki
The root `CLAUDE.md` SHALL keep the commands, the rule for which folder may import which, and the change workflow. It SHALL carry a routing table with a row for each folder the docs checker's routing rule names: each audience folder that holds a page, and each folder directly under `wiki/contributing/`. A row covers a folder when it links a page anywhere under that folder.

#### Scenario: A new topic folder
- **WHEN** a folder exists directly under `wiki/contributing/`
- **THEN** the routing table SHALL have a row that links a page under it

#### Scenario: No stale folder name
- **WHEN** a routing row names a wiki folder in inline code
- **THEN** that folder SHALL exist
