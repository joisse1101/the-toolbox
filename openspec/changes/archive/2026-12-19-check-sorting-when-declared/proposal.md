## Why

PR #207 made the shipped `scripts/check_docs.py` apply the sorting checks on every run. The story-to-code sample builds its mock repo with that checker and a flat wiki, so `sample-stages.test.mjs` and CI's toolkit job now fail. The same happens to any project that gets the new checker while its wiki is still unsorted, and `/jois-code:archive`'s own docs-check step would refuse such a project. `/jois-init:docs` only offers the new checker after a migration, but a copy of the template checker can still meet an unsorted wiki (the sample, a manual copy, a reinstall).

## What Changes

- A full run of the template checker applies the tree, sidebar, Home and topic-folder routing checks only when `wiki/Writing-The-Docs.md` has a `##` heading that starts with `Sorting`, the same rule `/jois-code:archive` and the OpenSpec guidance use.
- Without that heading, a full run checks routing by the previous rule: one row per folder directly under `wiki/`.
- `--only sorting` stays strict on every wiki, because `/jois-init:docs` step 2 decides from it whether to migrate.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `toolkit-init-docs`: the sorting checks of a full run apply only to a wiki whose docs standard has the Sorting section.

## Impact

- `toolkit/skills/jois-init-docs-templates/scripts/check_docs.py` and its tests; the starter wiki already carries the Sorting section, so a fresh project is checked in full.
- `node --test toolkit/tests/story/sample-stages.test.mjs` passes again with the sample unchanged.

Wiki pages:
- modified wiki/toolkit/Docs-Setup.md
