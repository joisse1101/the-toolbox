# Proposal

## Why

In the opsx flow nothing in the proposal or the tasks asks which wiki pages a change touches, so the docs work is found and done late, by the archive session, from one line of guidance. The story flow plans it up front through the slice's "Changes to existing specs" table. The reference opsx project already plans its docs by hand (an Impact line naming the pages, and a docs task in each group), but no template carries that habit. This is change 6 of issue 172.

## What Changes

- `/jois-init:docs` step 7 offers four managed blocks in `openspec/config.yaml` as one write, with one diff and one question, instead of the one archive block:
  - `rules.proposal`: the Impact section ends with a "Wiki pages" list, one line per page with `added`, `modified` or `removed` and its path, or `Wiki pages: none` with a reason.
  - `rules.tasks`: every listed page is covered by a docs task in the group whose work changes it, so every docs task comes before any final test or integration-check task. The docs task does the navigation edits (sidebar, Home, routing row) and its Verify line runs the docs check.
  - `operations.apply.guidance`: how a docs task writes a page. The `## Current design` rule and the pointer to `wiki/Writing-The-Docs.md` move here from the archive block, because the page is now written at apply time.
  - `operations.archive.guidance`: archive checks that the planned docs work was done instead of doing it, and stops and names what is missing. A change whose proposal has no "Wiki pages" list was planned before these rules, and archive updates its pages as before.
- Init creates the `rules:` key and its lists when missing, appends each block after the project's own entries, never touches `jois-init:opsx` blocks or hand entries, and restores the file if the YAML no longer parses.
- A hand-written entry in `operations.archive.guidance` that names `wiki/` and sits outside every marker block is shown and offered for removal on its own question, because a hand line such as "update the page before archiving" contradicts the check. Such entries in `rules.proposal` and `rules.tasks` are only reported.
- New template files `openspec-proposal-rules.yml`, `openspec-tasks-rules.yml` and `openspec-apply-guidance.yml` beside the existing `openspec-archive-guidance.yml`.
- This repo's `openspec/config.yaml` gets the four blocks. Its hand-written final test task entry stays as it is.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `toolkit-init-docs`: the OpenSpec guidance becomes four blocks (proposal and tasks rules, apply guidance, archive check), with placement, parse check, report value and hand-line handling.

## Impact

Toolkit files:

- `toolkit/commands/jois-init/docs.md`: Markers, Files without markers, step 7, step 8, step 9 field list and the version.
- `toolkit/skills/jois-init-docs-templates/`: three new template files, `openspec-archive-guidance.yml` rewritten as a check, and `SKILL.md`.
- `toolkit/tests/test_init_docs_command.py` and a new `toolkit/tests/test_init_docs_openspec.py` for the templates and this repo's copy.

This repo's files:

- `openspec/config.yaml`: the four blocks.

Out of scope: the generated `/opsx:*` commands (the change works only through `openspec/config.yaml`), `/jois-init:opsx` and its blocks, the story-to-code flow, the glossary (change 7) and seeded contributor pages (change 8). Existing projects get the rules only on their next `/jois-init:docs` run.

Wiki pages:

- modified `wiki/toolkit/Docs-Setup.md`
- modified `wiki/toolkit/Task-Recipes.md`
- modified `wiki/toolkit/Toolkit-Guide.md`
- modified `wiki/Workflow.md`
- modified `wiki/Writing-The-Docs.md`
