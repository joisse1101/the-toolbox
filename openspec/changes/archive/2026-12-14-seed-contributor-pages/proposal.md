# Proposal

## Why

`/jois-init:docs` sets up the wiki's structure and its standard, but a fresh project still has no page that tells a contributor how to set the project up, how to run its tests or where things live. Those pages exist in the best reference wiki only because its owner wrote them by hand, and both code flows only ever update "the page this change affects", so nothing ever seeds them. This is change 8 of issue 172.

## What Changes

- A new command, `/jois-init:contributing`, reads the codebase (the file list of tracked and untracked, not ignored, files, manifests, CI files, the README and `CLAUDE.md`) and drafts three contributor pages in a new topic folder: `wiki/contributing/setup.md`, `wiki/contributing/testing.md` and `wiki/contributing/repository-layout.md`.
- Each page is drafted from a skeleton in the template folder, `jois-init-docs-templates/contributor-pages/`, so its headings are fixed and a section with no evidence is dropped rather than left empty.
- Each page is shown in full, together with its Home link and its sidebar link, and written only after the user approves it. The user can also ask for a change or skip the page. Only an answer given after the page is printed counts, so a headless run, with no answer or with answers in its prompt, writes nothing.
- The command runs nothing from the project. A command it found in a file is labelled by where it came from, and each page ends with a `## Checked and unchecked` section, as the docs standard asks.
- After the pages, once a page of the three exists, the command asks on its own question about one routing row in the root `CLAUDE.md` that links the pages that exist, found and appended by the same rule `/jois-code:archive` uses. It never creates `CLAUDE.md`.
- A page that already exists, in the folder in any letter case or as a page Home already links that covers the same kind, is never changed. A re-run offers only a missing Home link, sidebar link or routing row.
- The command never reads secrets (`.env` files other than examples, key and credential files) and never writes a value, token, internal host name or email address into a page, because the wiki is published.
- `/jois-init:docs` names the new command at the end of its report when `wiki/contributing/` does not exist. Its rule that the routing table is repo-owned now names both commands that append rows.
- This repo's wiki documents the command.

## Capabilities

### New Capabilities

- `toolkit-init-contributing`: the command that drafts and writes the seeded contributor pages, their navigation and their skeletons.

### Modified Capabilities

- `toolkit-init-docs`: the report names `/jois-init:contributing` when the contributor folder is missing, and the repo-owned routing table may get rows from the archive command and the new command.

## Impact

Out of scope: drafting a coding-standards or release page, keeping the seeded pages current after the first write (the code flows' docs tasks do that), and running any project command to check a page.

Toolkit files:

- `toolkit/commands/jois-init/contributing.md`: new.
- `toolkit/skills/jois-init-docs-templates/contributor-pages/setup.md`, `testing.md` and `repository-layout.md`: new skeletons.
- `toolkit/skills/jois-init-docs-templates/SKILL.md`: contents and version.
- `toolkit/commands/jois-init/docs.md`: step 9 sentence, the routing-table rule wording and the version.
- `toolkit/tests/test_init_contributing_command.py`: new, with command pins, skeleton pins and a checker run over the skeletons.
- `toolkit/tests/test_init_docs_command.py`: one test for the step 9 sentence.
- `toolkit/README.md`: the docs row names the new command.

Wiki pages:

- modified `wiki/toolkit/Docs-Setup.md`
- modified `wiki/toolkit/Toolkit-Guide.md`
- modified `wiki/toolkit/Task-Recipes.md`
