# Proposal

## Why

The docs checker that `/jois-init:docs` ships catches a page that is missing from `Home.md` or `_Sidebar.md`, but it never notices a topic folder with no row in the root `CLAUDE.md` routing table. A reader who starts from `CLAUDE.md` is then never sent to that topic, and a story-to-code project already lives with this gap. This is change 1 of 8 in issue 172, and it comes first so that the checker guards every later change.

## What Changes

- The checker fails, once per topic folder, when the root `CLAUDE.md` has no routing-table row that links a page under that folder. A topic folder is a folder directly under `wiki/`. The message names the folder and says what to add.
- The `Home.md` and `_Sidebar.md` entries need no new code. The existing per-page checks already fail when any page of a topic is missing from either file, so a whole new topic fails both. This change adds tests that pin that with a new topic, so the three navigation files are guarded by one named group of tests.
- A repo with no root `CLAUDE.md`, or a wiki with no topic folder (every page directly in `wiki/`), is unaffected.
- The repo's own copy of the checker and its tests (`scripts/`) is refreshed from the template, so this repo is guarded by the same check.
- `/jois-init:docs` tells the user what to do when the checker reports a missing routing row after step 4, because step 6 (the routing offer) runs after the first check.
- The wiki page `wiki/toolkit/Docs-Setup.md` and the recipe in `wiki/toolkit/Task-Recipes.md` list the new failure.

Not in this change: the `/jois-code:archive` step that adds the sidebar entry and routing row (change 2), and moving the routing table out of init's managed block (change 2). Until change 2 lands, the first archive of a new topic fails the routing check and the user adds the row by hand. It already fails today for a missing sidebar entry.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `toolkit-init-docs`: the shipped checker gains a requirement that every topic folder has a routing row in the root `CLAUDE.md`, and the shipped tests must cover it and the whole-topic Home and sidebar failures.

## Impact

- `toolkit/skills/jois-init-docs-templates/scripts/check_docs.py` and its test file: the new check and tests.
- `scripts/check_docs.py` and `scripts/tests/test_check_docs.py`: copies of the two files above, kept identical.
- `toolkit/skills/jois-init-docs-templates/SKILL.md` and `toolkit/commands/jois-init/docs.md`: the checker's description, the step-4 note and version bumps.
- `wiki/toolkit/Docs-Setup.md` and `wiki/toolkit/Task-Recipes.md`: the list of checks.
- Projects that re-run `/jois-init:docs` are shown the checker diff before it is replaced. A project whose `CLAUDE.md` has no routing row for a topic folder fails its docs check after it accepts the new checker, which is the intended effect.
