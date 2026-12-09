# Spec Delta

## ADDED Requirements

### Requirement: Topic folders reachable from every navigation file
The shipped checker SHALL fail, once per topic folder, when the topic is missing from `Home.md`, from `_Sidebar.md` or from the routing table of the root `CLAUDE.md`. A topic folder is a folder directly under `wiki/` that holds at least one page. A topic has a `Home.md` or `_Sidebar.md` entry when a page under it is linked there, and a routing row when a table row of the root `CLAUDE.md` links a page under it.

#### Scenario: New topic with no navigation at all
- **WHEN** `wiki/payments/overview.md` exists and none of `Home.md`, `_Sidebar.md` or the root `CLAUDE.md` links a page under `wiki/payments/`
- **THEN** the checker SHALL exit with failure and report the page as an orphan of `Home.md`, report it as missing from `_Sidebar.md`, and report that topic `payments` has no routing row

#### Scenario: Routing row missing only
- **WHEN** a topic's pages are linked from `Home.md` and `_Sidebar.md` and no table row of the root `CLAUDE.md` links a page under the topic
- **THEN** the checker SHALL exit with failure with one problem that names `CLAUDE.md` and the topic folder

#### Scenario: Routing row present
- **WHEN** a table row of the root `CLAUDE.md` links `wiki/payments/overview.md`
- **THEN** the checker SHALL NOT report a routing problem for `payments`, even when that row links only one of the topic's pages

#### Scenario: Link under a nested folder counts
- **WHEN** a table row links `wiki/viewer/architecture/Portal.md`
- **THEN** the checker SHALL treat the topic `viewer` as having a routing row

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
- **WHEN** a table row links `wiki/payments/gone.md`, which does not exist, and no other row links the topic
- **THEN** the broken link SHALL be reported once by the `CLAUDE.md` link check, and the topic SHALL count as routed
