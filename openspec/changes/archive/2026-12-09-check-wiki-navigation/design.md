# Design

## Context

The checker lives in two identical files: the template at `toolkit/skills/jois-init-docs-templates/scripts/check_docs.py` and this repo's own copy at `scripts/check_docs.py`. Their tests are copies too. Nothing in the toolkit keeps them equal, so the tasks copy the template over the repo file.

The checker already fails a page that is not linked from `Home.md` (`check_orphans`) and a page that is not linked from `_Sidebar.md` (`check_sidebar`), each once per page. It already checks that a `CLAUDE.md` link into `wiki/` resolves (`check_claude_wiki_links`). The routing table is the only navigation file with no check on its content.

`wiki/` topic folders in this repo are `toolkit/` and `viewer/`, and `viewer/architecture/` is nested inside the second. The `project-wiki` spec already says the routing table has "one row per top-level wiki folder", so the topic is the first folder under `wiki/`.

## Goals / Non-Goals

**Goals:**
- One new check, named after what it guards, that fails with a message a person can act on.
- The same checker in this repo and in the template, so this repo is guarded by what it ships.

**Non-Goals:**
- Editing `CLAUDE.md`, the sidebar or `Home.md`. Change 2 makes archive do that.
- Moving the routing table out of init's managed block (change 2).
- A topic-level message for `Home.md` and `_Sidebar.md`. See the first decision.

## Decisions

**Add code only for the routing row; pin Home and sidebar with tests.** Every page of a new topic already fails the `Home.md` and sidebar checks, so a topic-level check there would report the same fault a second time. The tests added in this change create a whole new topic and assert all three failures, which turns the issue's three requirements into one named group. The alternative, one topic-level message that replaces the per-page ones, would hide which page of a half-linked topic is missing.

**A routing row is a table line with a link under `wiki/<topic>/`.** The starter block in `claude-md-routing.md` is a table, and its text says "Add one row per topic folder". A link in a paragraph or a bullet does not route a reader, so it does not count. A fenced code block does not count either, matching the other checks. The row may link any page under the topic, nested ones included, because the first page of a topic is a writing choice and not a fact the checker can know. The target need not exist, because `check_claude_wiki_links` already reports a broken target and a second message would repeat it.

**Only the root `CLAUDE.md` is read, and a missing one skips the check.** Routing is a root-level idea in the starter block, and the init command lets the user decline `CLAUDE.md` entirely, so a repo with none has nothing to route from.

**One problem per topic, anchored at `CLAUDE.md:1`.** The message reads `CLAUDE.md:1: topic 'payments' has no routing row (add a table row that links a page under wiki/payments/)`. The line is 1 because the fault is an absence and no line holds it. Topics are sorted by name so the output is stable.

**Reuse the link regex and the fence helper.** The check uses `build_wiki.LINK_RE` and `_lines_outside_fences` as its neighbours do, so it follows their rules for anchors and fences.

## Risks / Trade-offs

[A project that never routed a topic fails after it accepts the new checker] → This is the purpose. `/jois-init:docs` shows the checker diff before replacing it, and its step 4 now tells the user the fix.

[The first archive of a new topic fails on the routing row until change 2 lands] → The archive command already stops and names the failure, and it already fails today for a missing sidebar entry. The user adds the row by hand. Change 2 removes this.

[A project that routes with bullets, not a table, fails] → The starter block and the `project-wiki` spec both say table. A project may add a table row beside its bullets.

## Migration Plan

Copy the template checker and its tests over `scripts/` in this repo, then run `python scripts/check_docs.py`. This repo's `CLAUDE.md` already has rows for `toolkit` and `viewer`, so it passes with no edit. Other projects get the change when they re-run `/jois-init:docs` and accept the diff. Rolling back means restoring the two files from git.
