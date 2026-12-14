# Proposal

## Why

An end-to-end run of both code flows in mock repos (issue #172) found three bugs in the wiki workflow. `/jois-code:archive` refuses every rerun once a first archive has added a routing row to the root `CLAUDE.md`, the GitHub publish workflow warns about old browser edits on every run, and `/jois-init:docs` adds a second `## Where the docs are` heading to a `CLAUDE.md` that already has one.

## What Changes

- `/jois-code:archive` counts the root `CLAUDE.md` with `wiki/` and the slice's own `ARCHIVED.md` and `source.json` when it decides whether a `Tested commit` or `Reviewed commit` behind `HEAD` is still current. Its own commit stages that file when it appends a routing row, and the file holds instructions, not code. Only the root file counts; a `CLAUDE.md` in a subfolder is still a change. Steps 3 and 4 and the Resuming section say the same.
- `/jois-git:write-pr` and `/jois-git:update-pr` use the same rule when they read `validation.md` and `review.md` for the PR body, so a PR whose archive added a routing row keeps its validation and review bullets.
- The shipped `wiki-publish.yml` workflow (and this repo's identical copy) finds its last publish with `git log --fixed-strings --author="github-actions[bot]"`. Before, `[bot]` was read as a regular-expression character class, the last publish was never found, and every run warned about all earlier commits not made by the bot.
- `/jois-init:docs` step 6 puts the managed routing block in place of an existing `## Where the docs are` heading line outside the markers, instead of appending a second heading at the end of the file. The starter table, when one is added, sits directly below the end marker, and the section's own lines follow unchanged. A rerun does not repair a file that already has two headings.
- Versions: archive 2.8.0, docs 1.11.0, write-pr 2.11.0, update-pr 1.10.0, all dated 2026-12-14.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `code-archive`: the currency rule for a validation or review behind `HEAD` also accepts the root `CLAUDE.md`.
- `toolkit-init-docs`: the publish workflow matches its bot name as fixed text, and the routing section reuses an existing `## Where the docs are` heading.

## Impact

- `toolkit/commands/jois-code/archive.md`, `toolkit/commands/jois-git/write-pr.md`, `toolkit/commands/jois-git/update-pr.md`, `toolkit/commands/jois-init/docs.md`
- `toolkit/skills/jois-init-docs-templates/workflows/wiki-publish.yml` and `.github/workflows/wiki-publish.yml`
- Tests: `toolkit/tests/test_archive_command.py`, `toolkit/tests/test_pr_commands.py`, `toolkit/tests/test_init_docs_command.py` (which also pins the workflow)
- Projects that already ran `/jois-init:docs` get the workflow fix on their next run (the block differs, so the command offers to replace it).

Wiki pages:
- modified wiki/toolkit/Command-Details.md
- modified wiki/toolkit/Docs-Setup.md
