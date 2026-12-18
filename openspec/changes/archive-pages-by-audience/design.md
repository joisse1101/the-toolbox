## Context

Change 1 (`sort-wiki-by-audience`, PR #207) shipped the sorted wiki: the Sorting section of `wiki/Writing-The-Docs.md`, the checker's tree, sidebar, Home and routing checks, and page kinds where a topic has one user page and one contributor page. `/jois-code:archive` (`toolkit/commands/jois-code/archive.md`, steps 5 and 7) still writes the three-page topic folder directly under `wiki/` and reads a `## Using` heading for Home placement. The story-to-code sample's wiki is flat and unsorted, and its recorded stages are pinned by `toolkit/tests/story/sample-stages.test.mjs`.

## Goals / Non-Goals

**Goals:**
- A slice archived into a sorted wiki passes the checker with no hand fix.
- An unsorted wiki, the sample included, archives exactly as today.

**Non-Goals:**
- Moving or splitting existing topic folders or flat pages into the sorted layout. The `/jois-init:docs` migration owns moves.
- Re-recording the sample stages.
- Sorting this repo's wiki (change 3).

## Decisions

**D1. One detection rule, shared with the OpenSpec flow.** The wiki is sorted when `wiki/Writing-The-Docs.md` has a `##` heading starting with `Sorting`. The OpenSpec guidance blocks of change 1 say "when wiki/Writing-The-Docs.md has a Sorting section", so the two archive flows cannot disagree. Running the checker with `--only sorting` was rejected as the detector: an unsorted wiki with the new standard page would then flip layouts mid-migration, and archive would need the template path.

**D2. Two pages per new topic, named for the topic.** The user page carries the `overview.md` content and the contributor page carries the `reference.md` and `design.md` content, in that order, with `## Current design`, the marked blocks and `## Sources`. Both files may share a name, because the flat published name includes the folders (`user-guide-habits-Streaks` and `contributing-habits-Streaks`), so `check_names` and `build_wiki.py` accept it.

**D3. Component folder chosen as the Sorting section says.** The shipped Sorting section lets a one-component project put pages directly in the audience folder, and says a person decides on a new component folder. So archive reuses the component folder that covers the code; puts the page directly in the audience folder when that folder has no component folders; and names a new component folder only when the audience folder has component folders and none fits, which the map approval decides (run mode logs it). This is the same "extend before create" rule archive already uses for topics.

**D4. Existing topics are extended in place.** Line 165's "never move, split or rename a page" stays the rule in both layouts, so links from `CLAUDE.md` and other pages keep working. A sorted wiki may therefore hold an old three-page folder under `contributing/<component>/`, which the checker accepts.

**D5. Navigation by folder, checked before commit.** A link goes after the folder's direct pages and before its subgroups, which is the checker's order rule. A new folder's group and heading go at the end of the parent in both files, so the folder order stays equal. The existing "wiki passes its check" step runs the full checker, which now includes the sorting checks, and stops the commit on a problem.

**D6. Routing rows by the checker's rule.** Rows are needed per audience folder with a page at any depth and per folder directly under `contributing/` with a page, the same set as `routing_topics()`; a row linking a page anywhere under a folder counts for it, as `check_routing` reads it. A row links the contributor page, plus the user page in the same cell, matching today's "user guide page linked beside" form.

**D8. A contributor page is a design page.** Every rule that names `design.md` (current design, seeding, append-only, blocks, rerun, Known limits, Sources) also applies to a contributor page, except that its `## Current design` sits after the reference tables, as the shipped page kinds say, and a "flat topic page" means any single page that covers a topic, wherever it sits, because a sorted wiki has no root topic pages.

**D7. Live test of both paths.** The mock repo at the `validated` stage tests the unchanged folder path. A second run adds the template's `Writing-The-Docs.md` and checker to a fresh copy, sorts it with `migrate/sort_wiki.py`, then archives, and must pass `check_docs.py`. The headless session cannot type slash commands (`--disable-slash-commands`), so its prompt tells it to follow the project copy `.claude/commands/jois-code/archive.md` by path and print the version it read; the global copy is never involved.

## Risks / Trade-offs

- [The model mis-picks a component folder] → the map names each target and says when a folder is new; in run mode the choice is logged in `decisions.md` and shows in the PR diff.
- [Live runs cost model tokens] → two headless Sonnet runs, no sample re-recording.
- [A global archive copy shadows the project copy during the live test] → the run follows the project file by path and prints its version; the global copy is never reinstalled without the user's word.

## Migration Plan

Ships after change 1. Projects whose wiki is sorted by `/jois-init:docs` get the new layout on their next archive after the toolkit is reinstalled; unsorted projects see no change.
