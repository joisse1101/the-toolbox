# Docs Setup

This page explains what `/jois-init:docs` writes into a project, how the nested wiki layout works and what the command cannot do for you. The command sets up a docs process in the project it runs in. The pages live in the repo, are checked for drift on every pull request and are copied one way to the GitHub wiki. The short recipe is on [Task Recipes](Task-Recipes.md), and the item list is in the [Toolkit Guide](Toolkit-Guide.md).

The command needs the `jois-init-docs-templates` skill folder, which holds every file it writes. Install it with `.\Install-Toolkit.ps1 -Skill jois-init-docs-templates`, in the project or in `~/.claude`. If neither has it, the command says so, names `Install-Toolkit.ps1` and writes nothing.

The command first checks the project (a git repo, a GitHub remote, `wiki/`, a root `CLAUDE.md`, `openspec/config.yaml`) and reports what it found. It then asks about each write on its own yes or no question, and a no skips only that write.

## What it writes

- `scripts/check_docs.py` and `scripts/build_wiki.py`: the checker and the builder, plain Python with no install step.
- `scripts/tests/test_check_docs.py` and `scripts/tests/test_build_wiki.py`: their tests.
- `.github/workflows/docs-check.yml`: runs the checker on every pull request.
- `.github/workflows/wiki-publish.yml`: publishes the pages to the wiki.
- One checklist line in `.github/pull_request_template.md`, created when the template is missing. <!-- docs-check: ignore -->
- A starter `wiki/Home.md` and `wiki/_Sidebar.md`, each written only when missing and edited by hand from then on.
- An optional routing section in the root `CLAUDE.md`: a heading and bullets between markers, and a starter routing table directly below them (see [The routing table](#the-routing-table)).
- When `openspec/config.yaml` exists, optional archive guidance that tells the archiver to update the affected page first, list each new page in `wiki/_Sidebar.md`, link a new topic folder from `wiki/Home.md` and add its row to the routing table in `CLAUDE.md`, then run `scripts/check_docs.py` and fix every problem it reports. It also tells the archiver that a change to a design that a wiki page holding `archive:` blocks (a `design.md` or a flat topic page) records edits that page's `## Current design` section, adding it under the page title on a `design.md` or before the first block on a flat page when it is missing. It edits a row in place and keeps its key at the start of the Source cell, never deletes a row (it marks it `Superseded by ...` instead), and never edits a slice's marked block or a `## Sources` row. The `jois-init:opsx` blocks are not touched.

It ends with a one-line report, each part marked `added`, `replaced`, `unchanged` or `skipped`.

## The nested layout

Pages sit in topic folders under `wiki/` at the repo root, for example `wiki/architecture/billing/refunds.md`. <!-- docs-check: ignore --> A project on the old layout runs `git mv docs/wiki wiki` and re-runs the command. The nested pages sit directly in `wiki/`, and the flat output is built only in a temporary folder.

`Home.md` and `_Sidebar.md` are both hand-written and carry no markers, so a re-run never changes them. The sidebar lists pages in the order you write them, so it can follow a reading order, and nothing generates it. The checker keeps the sidebar complete. It fails on a page not linked once from `_Sidebar.md`, a page linked twice, a sidebar link that does not resolve and a second sidebar link to `Home.md`, because the sidebar may link `Home.md` once, at the top. It also fails on a broken relative link, a page not linked from `Home.md`, a `CLAUDE.md` link into `wiki/` that names no file, a missing path in inline code and an oversized `CLAUDE.md`. It also fails once per topic folder (the first folder under `wiki/`) that has no routing row in the root `CLAUDE.md`. A routing row is a table row that links any page under the topic, nested pages included, and the linked page need not exist, because the broken-link check already reports that. A link in a paragraph, a bullet or a fenced code block does not count. The check reads only the root `CLAUDE.md` and is skipped when the repo has none. A non-markdown file under `wiki/` also fails, because the wiki would not publish it.

The GitHub wiki is flat, so the builder joins folders with `-`: the page `wiki/architecture/billing/refunds.md` becomes `architecture-billing-refunds`. <!-- docs-check: ignore --> The builder rewrites links to match and keeps anchors. Two pages with the same flat name make it fail, and renaming or moving a page changes its wiki URL.

## The routing table

The routing section of `CLAUDE.md` has two parts. The heading and the fixed bullets sit between `jois-init:docs` markers, and the command manages them. The routing table sits directly below the end marker and has no markers, because the repo owns it from the first write. A re-run never compares the table with the template and never changes its rows, so rows that the project or the archive command added are safe. The table sits outside the block because a re-run replaces everything between the markers, and that once deleted hand-added rows and, in one project, a whole hand-written section.

A `CLAUDE.md` that has no markers but already has its own routing table gets only the heading and bullets. The command finds that table by its links, not by its header: it is the first table outside code fences that has a row linking a page under `wiki/<folder>/`. That is the same rule the checker and the archive command use, so all three agree on which table is the routing table.

### Migrating an old block

An older version put the table inside the markers. When a re-run finds a table between the markers, it shows one diff and asks one question. The new file keeps every row and every hand-written line, and the diff makes three moves:

- Hand lines between the begin marker and the `## Where the docs are` heading move, word for word, to directly above the begin marker.
- The table moves, word for word, to directly below the end marker.
- When a routing table already sits outside the markers, the rows it lacks are appended to it in its column style, and the inside table is removed. A row is never dropped as redundant.

A yes writes the file and reports `CLAUDE.md routing: replaced`. A no leaves the file as it is and reports `CLAUDE.md routing: skipped (declined)`. A declined repo still passes the checker, because the checker finds a routing row anywhere in `CLAUDE.md`. If the heading cannot be found, the command does not guess where the hand lines end. It still carries the table out and says that every other line between the markers would be lost, so you can decline.

## One-time wiki setup

The command cannot do these three things, and it states them after it adds the publish workflow:

- Enable the wiki in the repo (Settings, Features, Wikis).
- Create one first wiki page in the web interface, because git cannot clone an empty wiki.
- Set Actions workflow permission to read and write (Settings, Actions, General, Workflow permissions).

## The overwrite rule

Publishing is one way, from `wiki/` to the wiki, and nothing syncs back. Each publish deletes every wiki page that is not in `wiki/`. Before it overwrites, the workflow warns about wiki commits not made by the Actions bot, and then publishes anyway. Edit pages in the repo, never in the wiki.

## Re-running

Every managed block sits between `jois-init:docs begin` and `jois-init:docs end` markers. A re-run replaces the block in place and never adds a second copy, and text outside the markers is kept. A hand edit between the markers is overwritten. A file that has no markers and differs from the template is shown as a diff and needs a yes before it changes. The two starter wiki pages and the routing table are the exception: they carry no markers and are never changed once they exist. Only the migration above moves table rows, and it keeps every one.

## What is unchecked

The first real publish to a GitHub wiki is unchecked. The workflow runs only on GitHub, and this repo's tests cover the builder offline.
