# Proposal

## Why

The best wiki among the reference projects is readable because its owner wrote the conventions down by hand: a Home split by audience, plain-English terms in a glossary, purpose-first pages and labels for what is checked. No template carries those conventions, so a project set up by `/jois-init:docs` starts with none, and neither archive flow knows how a page should read. This is change 5 of issue 172.

## What Changes

- `/jois-init:docs` offers a new starter page, `wiki/Writing-The-Docs.md`. It states the page kinds, the two audience sections of Home (using and contributing), the readability rules, how pages use a glossary and how they label what is known, assumed and unchecked.
- The toolkit's standard text sits between `jois-init:docs` markers, so a re-run offers template updates as a diff. A `## This project's conventions` section below the end marker belongs to the repo and is never changed on a re-run.
- The starter `wiki/Home.md` gets a `## Using` and a `## Contributing` section and links the page under Contributing. The starter `wiki/_Sidebar.md` links it too.
- When a project already has `Home.md` or `_Sidebar.md`, init offers one yes/no question for each to append the link to the page. These two appends are the one exception to "a re-run never changes a starter page", because without them the checker fails, and on GitLab the pre-push hook would block every push.
- Init's one-line report gains a host-neutral field, `docs standard:`.
- `/jois-code:archive` reads the page when it exists and writes the wording of every page by it: glossary links, certainty labels and audience. Archive's own structure (markers, `## Current design`, `## Sources`, the table columns) wins where the two differ, and the page can never widen what archive writes or skip a diff or a check.
- When `wiki/Home.md` has a `## Using` and a `## Contributing` heading, archive puts each new Home link in its page's audience section: `overview.md` and a flat topic page under Using, `reference.md` and `design.md` under Contributing. Otherwise the existing sibling rule applies.
- The OpenSpec archive guidance gains one line that points to the page when it exists. This repo's `openspec/config.yaml` gets the same line.
- This repo's own wiki gets the page, linked from Home and the sidebar.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `toolkit-init-docs`: the starter docs standard page, its managed block and repo-owned section, the starter Home's audience sections, the two link appends, the report field, and the guidance line.
- `code-archive`: archive follows the standard page for wording, within its own structure, and places Home links by audience when Home has both sections.

## Impact

Toolkit files:

- `toolkit/commands/jois-init/docs.md`: Rules, Markers, step 4, read-back, the report, and the version.
- `toolkit/skills/jois-init-docs-templates/`: a new `wiki/Writing-The-Docs.md`, the starter `Home.md` and `_Sidebar.md`, `openspec-archive-guidance.yml`, `SKILL.md`, and a starter-wiki test in `scripts/tests/test_check_docs.py`.
- `toolkit/commands/jois-code/archive.md`: Rules, step 5 navigation, run-mode log, and the version.
- `toolkit/tests/test_init_docs_command.py` and `toolkit/tests/test_archive_command.py`.

This repo's files:

- `openspec/config.yaml`: the guidance line.
- `wiki/Writing-The-Docs.md`, `wiki/Home.md`, `wiki/_Sidebar.md`.

Wiki pages:

- `wiki/toolkit/Docs-Setup.md`, `wiki/toolkit/Command-Details.md`, `wiki/toolkit/Toolkit-Guide.md` and `wiki/toolkit/Task-Recipes.md` where they list what init writes or how archive places links.

Out of scope: filling `wiki/Glossary.md` from the lexicon (change 7), the opsx proposal and tasks rules (change 6) and seeded contributor pages (change 8). Existing projects get the page and the guidance line only on their next `/jois-init:docs` run.
