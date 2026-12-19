## Context

The full checker run in PR #207 always applies the sorting checks. The sample's mock repo copies the template checker next to a flat wiki, which breaks `sample-stages.test.mjs` and CI.

## Goals / Non-Goals

**Goals:** a flat wiki passes a full run as before; a wiki that declares the sorted standard is fully checked; `--only sorting` still reports every sorting problem.

**Non-Goals:** sorting the sample's wiki or re-recording its stages.

## Decisions

**D1. One declaration rule.** A full run applies the sorting checks when `wiki/Writing-The-Docs.md` has a `##` heading starting with `Sorting` (any letter case). `/jois-code:archive` (change `archive-pages-by-audience`) and the OpenSpec guidance blocks use the same rule, so the checker, archive and the OpenSpec flow agree on what a sorted wiki is. The starter wiki and the migration both bring the template page, so new and migrated projects are fully checked.

**D2. Old routing rule for an undeclared wiki.** Without the heading a full run checks one routing row per folder directly under `wiki/`, which is what the checker did before PR #207, so an unsorted project sees no change.

**D3. `--only sorting` ignores the declaration.** It is the detector of `/jois-init:docs` step 2 and must report an unsorted wiki as unsorted.

## Risks / Trade-offs

- [A migrated wiki whose owner declined the docs standard block has no Sorting heading, so its sorting goes unchecked in full runs] → `/jois-init:docs` offers the block right after the migration, and `--only sorting` still finds drift.
- [Deleting the Sorting section silently turns the checks off] → it is a deliberate edit to the standard page, visible in review.
