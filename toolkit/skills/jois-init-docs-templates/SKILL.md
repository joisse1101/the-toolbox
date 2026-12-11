---
name: jois-init-docs-templates
description: Template files for the `/jois-init:docs` command (docs checker, wiki builder, GitHub workflows, GitLab publisher and pre-push hook, and their tests). Not for direct use; run `/jois-init:docs` instead.
metadata:
  version: "1.6.0"
  last_updated: "2026-12-10"
---
# Templates for /jois-init:docs

Purpose: this folder holds the files that `/jois-init:docs` copies into a project. It is not a skill to invoke.

## Contents

Each file serves one host, or both. The command reads the host from the `origin` remote and copies only the files of that host.

Both hosts:

- `scripts/build_wiki.py`: lists the pages under `wiki/` and flattens them for the GitHub wiki. It writes neither `Home.md` nor `_Sidebar.md`.
- `scripts/tests/test_build_wiki.py`: tests for the builder.
- `scripts/check_docs.py`: the drift checker (links, orphans of `Home.md`, inline-code paths, `CLAUDE.md` sizes, unpublished files). It keeps the hand-written `_Sidebar.md` complete (every page linked once, every link resolving, at most one link to `Home.md`) and checks that a `CLAUDE.md` link into `wiki/` names an existing file. It also fails once per topic folder (the first folder under `wiki/`) when the root `CLAUDE.md` has no table row that links a page under it, and it skips that check when there is no root `CLAUDE.md`.
- `scripts/tests/test_check_docs.py`: tests for the checker.
- `wiki/Home.md` and `wiki/_Sidebar.md`: the starter pages, with no markers. The command copies each only when it is missing, and the repo edits them by hand. The starter Home has a `## Using` and a `## Contributing` section, so each page goes in the section of its audience, and both starter pages link `Writing-The-Docs.md`.
- `wiki/Writing-The-Docs.md`: the docs standard page. The title and the standard text sit between `jois-init:docs` markers, so a re-run offers template updates as a diff, and a `## This project's conventions` section sits below the end marker with no markers, because the repo owns it. The command copies the page on its own question, after the two starter pages.
- `pr-checklist-line.md`: the one pull request checklist line. On GitHub it goes into `.github/pull_request_template.md`, and on GitLab into `.gitlab/merge_request_templates/Default.md`.
- `openspec-proposal-rules.yml`: the proposal rule for `openspec/config.yaml` (`rules.proposal`). It asks for a "Wiki pages" list at the end of the Impact section. Four-space indent.
- `openspec-tasks-rules.yml`: the tasks rule (`rules.tasks`). It asks for a docs task in the group whose work changes each listed page, before any final test or integration-check task. Four-space indent.
- `openspec-apply-guidance.yml`: the apply guidance (`operations.apply.guidance`) that says how a docs task writes a page: the `## Current design` rule and `wiki/Writing-The-Docs.md`. Six-space indent.
- `openspec-archive-guidance.yml`: the archive check (`operations.archive.guidance`). It checks that the planned docs work is done, archives nothing on a failure, and keeps an older-change path for proposals with no "Wiki pages" list. Six-space indent.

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
