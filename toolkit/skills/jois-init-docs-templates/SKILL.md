---
name: jois-init-docs-templates
description: Template files for the `/jois-init:docs` and `/jois-init:opsx` commands (docs checker, wiki builder, GitHub workflows, GitLab publisher and pre-push hook, their tests, and the OpenSpec guidance blocks), the contributor page skeletons that `/jois-init:contributing` drafts from, and the read-only check that compares a project's blocks with them. Not for direct use; run `/jois-init:docs`, `/jois-init:opsx` or `/jois-init:contributing` instead.
metadata:
  version: "1.9.2"
  last_updated: "2026-12-14"
---
# Templates for /jois-init:docs and /jois-init:opsx

Purpose: this folder holds the files that `/jois-init:docs` and `/jois-init:opsx` copy into a project, and a script that checks a project against them. It is not a skill to invoke.

## Contents

Each file serves one host, or both. The command reads the host from the `origin` remote and copies only the files of that host.

Both hosts:

- `scripts/build_wiki.py`: lists the pages under `wiki/` and flattens them for the GitHub wiki. It writes neither `Home.md` nor `_Sidebar.md`.
- `scripts/tests/test_build_wiki.py`: tests for the builder.
- `scripts/check_docs.py`: the drift checker (links, orphans of `Home.md`, inline-code paths, `CLAUDE.md` sizes, unpublished files). It keeps the hand-written `_Sidebar.md` complete (every page linked once, every link resolving, at most one link to `Home.md`) and checks that a `CLAUDE.md` link into `wiki/` names an existing file. It also checks that the pages are sorted by audience (folder tree, sidebar groups and Home headings agree; `--only sorting` prints only those problems). It fails once per audience folder that holds a page, and once per folder directly under `contributing/`, when the root `CLAUDE.md` has no table row that links a page under it, and it skips that check when there is no root `CLAUDE.md`.
- `scripts/tests/test_check_docs.py`: tests for the checker.
- `wiki/Home.md` and `wiki/_Sidebar.md`: the starter pages, with no markers. The command copies each only when it is missing, and the repo edits them by hand. The starter Home has a `## User guide`, a `## Contributing` and an `## About the docs` section, and the starter sidebar has the matching groups, so each page goes under the heading of its folder. Both starter pages link `Writing-The-Docs.md`.
- `wiki/Writing-The-Docs.md`: the docs standard page. The title and the standard text sit between `jois-init:docs` markers, so a re-run offers template updates as a diff, and a `## This project's conventions` section sits below the end marker with no markers, because the repo owns it. The command copies the page on its own question, after the two starter pages.
- `openspec-proposal-rules.yml`: the proposal rule for `openspec/config.yaml` (`rules.proposal`). It asks for a "Wiki pages" list at the end of the Impact section. Four-space indent.
- `openspec-tasks-rules.yml`: the tasks rule (`rules.tasks`). It asks for a docs task in the group whose work changes each listed page, before any final test or integration-check task. Four-space indent.
- `openspec-apply-guidance.yml`: the apply guidance (`operations.apply.guidance`) that says how a docs task writes a page: the `## Current design` rule and `wiki/Writing-The-Docs.md`. Six-space indent.
- `openspec-archive-guidance.yml`: the archive check (`operations.archive.guidance`). It checks that the planned docs work is done, archives nothing on a failure, and keeps an older-change path for proposals with no "Wiki pages" list. Six-space indent.
- Contributor page skeletons: `contributor-pages/setup.md`, `contributor-pages/testing.md` and `contributor-pages/repository-layout.md`. Each holds a title, a purpose line, fixed `##` headings with one guidance comment each, and ends with `## Checked and unchecked`. `/jois-init:contributing` reads them to draft the pages of `wiki/contributing/`, and never copies them as they are.

Both hosts, for `/jois-init:opsx`:

- `opsx/openspec-opsx-apply-guidance.yml` and `opsx/openspec-opsx-archive-guidance.yml`: the commit guidance that `/jois-init:opsx` writes into `operations.apply.guidance` and `operations.archive.guidance` of `openspec/config.yaml`. Each file holds its own `jois-init:opsx` markers and the six-space indent of a guidance list.

The check, never copied into a project:

- `check/check_init.py`: reads a project and one command (`opsx` or `docs`) and prints a JSON report that says whether each block the command manages is `current`, `stale` or `missing`. It writes nothing and needs only Python and `git`. It holds a table of the marked templates above, and a toolkit test fails when a marked template is missing from that table. The folder `check/` is not copied into a project, and `scripts/` is, so nothing else may live in `scripts/`.

The migration, never copied into a project:

- `migrate/sort_wiki.py`: moves the pages of an unsorted wiki into the sorted tree and rewrites the links, the sidebar, Home and the routing rows. `/jois-init:docs` runs it from here, once, when a wiki is not sorted, and a project never gets a copy, because it needs it only once. The folder `migrate/` is not listed in the check's table of templates.

GitHub only:

- `workflows/docs-check.yml`: runs the checker on every pull request.
- `workflows/wiki-publish.yml`: builds the flat pages and mirrors them one way into the GitHub wiki.
- `claude-md-routing.md`: the routing section for the root `CLAUDE.md`. Its heading and bullets sit between the markers, and the starter table sits directly below the end marker with no markers, because the repo owns the table.

GitLab only:

- `scripts/publish_wiki.py`: publishes `wiki/` by hand to the GitLab wiki, keeping the folders. It runs the checker first.
- `scripts/tests/test_publish_wiki.py`: tests for the publisher, run against a local bare repository.
- `hooks/pre-push`: the git hook that runs the checker before each push, because the project has no CI runner. The command writes it into the clone's hooks folder with LF line endings.
- `claude-md-routing-gitlab.md`: the same routing section as `claude-md-routing.md`, with bullets that name the GitLab wiki, the publisher and the hook. The starter table below the end marker is the same.

## Rules

- Install this folder with the toolkit installer; the command reads it from `.claude/skills/` in the project or in `~/.claude/skills/`.
- Edit the files here, never the copies in a project: a re-run of the command replaces them.
