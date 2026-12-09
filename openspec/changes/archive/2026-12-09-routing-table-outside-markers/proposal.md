# Proposal

## Why

Init writes the routing table of the root `CLAUDE.md` inside its managed block, which is the text between the `jois-init:docs` markers. Every row a project adds therefore counts as a hand edit that a re-run of init offers to revert. Nothing adds rows either: `/jois-code:archive` may write only inside `wiki/`, and the opsx archive guidance does not mention the routing table. Archive also links a new topic from `Home.md` but not from `_Sidebar.md`. Since change 1 of issue 172 (#174), the docs checker fails on each of these gaps, so the first archive of a new topic fails the check until someone fixes the navigation by hand.

The opsx reference project shows the target. It splits pages by audience: a user guide folder plus contributor folders. Its Home and sidebar list every page in audience groups. Its routing table holds one row per area of code, kept outside the markers. This change makes both archive flows keep that navigation current. It also gives existing projects, this repo included, a safe way to move the table out of the block.

## What Changes

- The routing table moves out of init's managed block, and the repo owns it from then on, as it owns `Home.md` and `_Sidebar.md`. The block keeps only the heading and the fixed bullets. "Add one row per topic folder" becomes one of those bullets.
- A re-run of init migrates a table that is still inside the block, shown as one diff:
  - hand text above the `## Where the docs are` heading moves above the begin marker, word for word;
  - the table moves below the end marker, word for word, or its missing rows merge into a routing table already outside the block;
  - a yes reports `replaced`, and a no leaves the file as it is and reports `skipped (declined)`.
- `/jois-code:archive` finds the routing table by its links, in this order:
  - the first table with a row that links a page under `wiki/<folder>/`;
  - otherwise the table that links `wiki/Home.md`;
  - otherwise none, so archive adds a starter table.
- Archive appends a row after the table's last row, in that table's own column style.
- Archive adds every page it creates to `Home.md` and `_Sidebar.md`. Each page goes in its folder's group, after its last sibling, in the siblings' form. A page in a new folder starts a new group at the end.
- Archive adds a routing row for each new folder. A row for a feature users see links the user guide page beside the contributor page, in the same cell.
- Started by the user, archive shows each navigation edit as a diff. In run mode it writes them without asking and logs each one in `decisions.md`.
- **BREAKING (scope):** archive's write scope grows to the root `CLAUDE.md`. Archive may only edit that file, never create or overwrite it, and only to append a row or add the starter table. A slice row that points at `../CLAUDE.md` is still refused.
- The docs checker lets `_Sidebar.md` link `Home.md` at most once. It used to fail on any link. This applies to both the template copy and this repo's copy.
- The managed opsx archive guidance line also names the sidebar entry, the Home link and the routing row. It ends by telling the archiver to fix every problem the checker reports.
- This repo's own `CLAUDE.md` migrates too.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `toolkit-init-docs`: the routing table becomes repo-owned and sits outside the markers. A re-run migrates a table that is still inside them. The sidebar may link `Home.md` once. The opsx archive guidance names the navigation edits.
- `code-archive`: archive keeps Home, the sidebar and the routing table current for each new page and folder. Its write scope widens to appending to the root `CLAUDE.md`.

This repo's own routing table moves too, but `project-wiki` already asks only for one row per top-level wiki folder, wherever the table sits. So that spec does not change.

## Impact

Toolkit files that change:

- `toolkit/skills/jois-init-docs-templates/`: `claude-md-routing.md`, `openspec-archive-guidance.yml`, `wiki/_Sidebar.md` (its comment), `scripts/check_docs.py` and its tests.
- `toolkit/commands/jois-init/docs.md`: the Markers rules, step 4 (the "sidebar links Home.md" advice) and step 6 (routing and migration).
- `toolkit/commands/jois-code/archive.md`: step 5 (navigation targets), step 7 (writing them), the rules, `allowed-tools` (`Edit(CLAUDE.md)`, `Bash(git add CLAUDE.md)`), the staging check, the commit paths and the description.
- `toolkit/tests/test_archive_command.py`, which pins archive's write tools.

This repo's own files that change:

- `CLAUDE.md`, migrated.
- `scripts/check_docs.py` and `scripts/tests/test_check_docs.py`, kept identical to the template copies.
- `openspec/config.yaml`, the managed archive guidance line.
- `wiki/_Sidebar.md`, its comment only.

Wiki pages that change:

- `wiki/toolkit/Docs-Setup.md`
- `wiki/toolkit/Command-Details.md`
- `wiki/toolkit/Task-Recipes.md`

The story-to-code sample (`toolkit/sample/story-to-code/`) is used to test archive live. Its saved stages may need recording again, which costs model tokens, so the user is asked first.

Projects already set up keep working: the checker finds routing rows anywhere in `CLAUDE.md`, so a project that declines the migration still passes. Out of scope: rows that are already missing, such as a topic with no row today. The checker reports those, and the project adds them by hand.
