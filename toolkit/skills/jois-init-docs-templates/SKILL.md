---
name: jois-init-docs-templates
description: Template files for the `/jois-init:docs` command (docs checker, wiki builder, workflows and their tests). Not for direct use; run `/jois-init:docs` instead.
metadata:
  version: "1.3.0"
  last_updated: "2026-12-09"
---
# Templates for /jois-init:docs

Purpose: this folder holds the files that `/jois-init:docs` copies into a project. It is not a skill to invoke.

## Contents

- `scripts/build_wiki.py`: lists the pages under `wiki/` and flattens them for the GitHub wiki. It writes neither `Home.md` nor `_Sidebar.md`.
- `scripts/tests/test_build_wiki.py`: tests for the builder.
- `scripts/check_docs.py`: the drift checker (links, orphans of `Home.md`, inline-code paths, `CLAUDE.md` sizes, unpublished files). It keeps the hand-written `_Sidebar.md` complete (every page linked once, every link resolving, at most one link to `Home.md`) and checks that a `CLAUDE.md` link into `wiki/` names an existing file. It also fails once per topic folder (the first folder under `wiki/`) when the root `CLAUDE.md` has no table row that links a page under it, and it skips that check when there is no root `CLAUDE.md`.
- `scripts/tests/test_check_docs.py`: tests for the checker.
- `wiki/Home.md` and `wiki/_Sidebar.md`: the starter pages, with no markers. The command copies each only when it is missing, and the repo edits them by hand.
- `workflows/docs-check.yml`: runs the checker on every pull request.
- `workflows/wiki-publish.yml`: builds the flat pages and mirrors them one way into the GitHub wiki.
- `pr-checklist-line.md`: the one pull request checklist line.
- `claude-md-routing.md`: the routing section for the root `CLAUDE.md`. Its heading and bullets sit between the markers, and the starter table sits directly below the end marker with no markers, because the repo owns the table.
- `openspec-archive-guidance.yml`: the archive guidance entry for `openspec/config.yaml` (`operations.archive.guidance`).

## Rules

- Install this folder with the toolkit installer; the command reads it from `.claude/skills/` in the project or in `~/.claude/skills/`.
- Edit the files here, never the copies in a project: a re-run of the command replaces them.
