# Design

## Context

See proposal.md for the problem. The constraints that shape the approach:

- `/jois-init:docs` reaches every project, but the repo owns `Home.md`, `_Sidebar.md` and the `CLAUDE.md` routing table from the first write, and a re-run never changes them. Sorting an existing wiki therefore needs its own explicit write.
- The checker is one whole-file template. A project either has the old checker or the new one, so the stricter checks cannot be switched on per project without a flag.
- The command is a prompt with a narrow `allowed-tools` list. Its only script call today is `python scripts/check_docs.py`, which runs the project's own copy and not the template's.
- The two flows place pages differently. The opsx flow reads `wiki/Writing-The-Docs.md` through the apply guidance and is held to it by the checker in each docs task's Verify line. `/jois-code:archive` has its own placement rules, which change 2 rewrites.
- `test_init_docs_openspec.py` requires this repo's four OpenSpec blocks to equal the templates. `test_init_docs_command.py` pins the command's text and its step numbers.
- The reference wiki (an opsx-flow project) already sorts its sidebar this way, but its folders and section labels do not match its sidebar groups. It is the model for the grammar, not for the sync.

## Goals / Non-Goals

**Goals:**

- One rule for where a page goes, stated once in the docs standard page and the same in every project.
- A checker that decides mechanically whether the folder, the sidebar group and the Home heading agree.
- A path from an unsorted wiki to a sorted one that never leaves a project with a failing check.

**Non-Goals:**

- Changing `/jois-code:archive` (change 2) or sorting this repo's wiki (change 3).
- Generating `Home.md` or `_Sidebar.md`. Both stay hand-written. The checker only checks them, and the migration rewrites them once.
- Rules for page file names. Only folder names are constrained, because existing projects use both `Title-Case.md` and `lowercase.md` pages and renaming pages buys nothing for sorting.

## Decisions

### D1. The folder tree is the map

A page's folder path is its sidebar group path and its Home heading path. There is no separate map file and no per-page tag. A new component or layer is a new folder, and a person decides on it: the jois-code archive asks, and an opsx proposal lists it under "Wiki pages".

The alternative was to keep any folder layout and tag each page with its audience, component and layer. It was rejected because a page's location would then not say where it sits, and the tags could drift from the sidebar just as the folders do now.

### D2. The tree

- The root holds only `Home.md`, `_Sidebar.md`, `Glossary.md` and `Writing-The-Docs.md`.
- Level 1 is the audience. Only `user-guide/` and `contributing/` are allowed.
- Level 2 is the component under `contributing/` and a component or product area under `user-guide/`. A project with one component may put its pages directly in the audience folder.
- Level 3 is optional: a code layer under `contributing/`, a product area under `user-guide/`.
- No page sits deeper than three folders.
- Contributor pages for the whole repo (setup, testing, repository layout, workflow) sit directly in `contributing/`.
- Folder names are lowercase words joined by `-`. The label of a folder is its name with `-` read as a space, compared without letter case, so `user-guide` matches "User guide".

Level 2 and level 3 are not told apart by name. The checker enforces depth and match, not meaning, so a level-2 folder under `user-guide/` may be a product area in a one-component project. Writing-The-Docs explains the intent in words.

### D3. Sidebar grammar

```
- [Home](Home.md)                      <- root block: links before the first group,
- [Glossary](Glossary.md)                 root pages only (and Home once)
- [Writing the docs](Writing-The-Docs.md)

**User guide**                         <- level-1 group: a bold line on its own
- [Getting started](user-guide/getting-started.md)   <- pages directly in the folder first
- Viewer                               <- level-2 group: a bullet with no link
  - [Viewer guide](user-guide/viewer/Viewer-Guide.md)
  - Planning                           <- level-3 group, one indent deeper
    - [Story skills](user-guide/viewer/planning/Story-Skills.md)
```

- An optional `#` title line is allowed and ignored.
- A group's direct pages come before its subgroups, because Home's headings cannot return to a parent section after a subsection, and the two must match.
- Each folder that holds a page, directly or below, appears as exactly one group, in one place.
- Depth is set by indentation relative to the parent group's bullet, not by a fixed number of spaces, so two-space and four-space sidebars both parse.

The reference project's sidebar already uses bold audience lines and plain-text bullets for subgroups. This repo's `# Contents` title is allowed as the optional title.

### D4. Home grammar

- Text before the first `##` heading is free. It may link root pages.
- `##`, `###` and `####` headings name the level-1, level-2 and level-3 folders. A heading's label must match its folder's label, and its section's link items must be pages directly in that folder.
- A `##` heading that matches no folder, such as `## About the docs`, may hold only root pages.
- A link item is a list line whose first link is a wiki page, in the form `- [Title](path.md): purpose`. Other links in prose under a heading, such as "conventions are in [Coding standards](...)", are not navigation entries and are not checked for placement. They are still checked for resolving.
- A heading with no link items is allowed, so the starter can hold an empty `## User guide` section with a comment.
- The order of folder groups, and of pages within a group, is the same on Home as in the sidebar. Root pages are left out of the order comparison.

Root pages sit in the sidebar's top block and in Home's `## About the docs` section. The user chose this over listing them under Contributing, because it is how the reference project reads, and because a root page under a folder group would need an exception to "group equals folder".

### D5. Routing rows follow the contributor tree

A `CLAUDE.md` routing row is required for each audience folder that holds a page, and for each folder directly under `contributing/`. The old rule asked for one row per folder directly under `wiki/`, which would now be only `user-guide/` and `contributing/` and say nothing about the code. The row rule still counts any table row that links a page under the folder, as today.

The reference project's routing table already has a row per contributor area, so it passes once its folders move.

### D6. The template's checker runs read-only to detect sorting

The command runs the template's checker against the project, as `python <templates>/scripts/check_docs.py --root . --only sorting`. The new `--only sorting` option prints only the sorting problems. It writes nothing. `allowed-tools` gains a pattern for that path. A wiki with no sorting problems is sorted, and a project with no `wiki/` or no pages counts as sorted.

The alternative was a separate "is sorted" heuristic in the command's prose. It was rejected because the model would then judge sortedness by eye, and the checker that later gates the project would disagree with it.

### D7. Migration: the model proposes the map, a script applies it

The sorting step comes right after step 1 (Check the project), before the checker step, so the step numbers become one to ten.

1. The model reads `Writing-The-Docs.md`'s Sorting section in the template, the pages and the code layout, and drafts a move map: each page that is not in a sorted place gets a new path. It may also draft routing rows for folders the routing rule needs and the table lacks, in the table's column style.
2. It runs `python <templates>/migrate/sort_wiki.py --root .` with the map as JSON on standard input. Without `--apply` the script writes nothing, and it prints the moves and a unified diff of every file it would change.
3. The command shows the map as a table (old path, new path) and the script's diff, and asks one question.
4. On a yes it runs the script again with `--apply`, then runs the template's checker with `--only sorting` to confirm.

The script, not the model, does the mechanical work, so the diff shown is exactly what is written:

- It validates the map. Every target must be a sorted place, no two pages may share a target, and every unsorted page must be mapped. It refuses with a message otherwise.
- It moves each page with `git mv` when the file is tracked, so history follows the page.
- It rewrites every relative link to a moved page in every page under `wiki/`, and the links of moved pages to others.
- It rewrites every link and every inline-code path that names a moved page in every other tracked markdown file, such as each `CLAUDE.md` and `README.md`.
- It rebuilds `_Sidebar.md` from the new tree. Each page keeps the title its old sidebar link had, and pages are ordered by their old sidebar order.
- It rebuilds `Home.md`. The text before the first `##` stays. Each link item keeps its line, purpose included, under the heading of its new folder. Non-link lines of an old section go after the links of the folder that received most of that section's pages, so no text is lost.
- It appends the drafted routing rows to the routing table, which it finds by the same rule the checker uses.

The script lives in the template folder's `migrate/` folder and is never copied into a project, like `check/check_init.py`, because a project needs it once. It uses the standard library only, and its tests live in `toolkit/tests/test_sort_wiki.py`.

The alternative was to let the model move files and edit links by hand with Edit calls. It was rejected because a wiki of twenty pages means hundreds of link edits, a missed one fails the check only after the write, and the diff shown before the question could not be guaranteed to equal what was written.

### D8. What waits for a sorted wiki

| Part | Sorted wiki | Unsorted wiki, migration declined |
| --- | --- | --- |
| `scripts/check_docs.py` and its test | offered as today | `skipped`; the old checker stays |
| `scripts/build_wiki.py` and its test | offered | offered (unchanged by sorting) |
| `Writing-The-Docs.md` managed block | offered | `skipped`; it would state a rule the wiki breaks |
| `CLAUDE.md` routing block | offered | `skipped`; its bullet names the new row rule |
| Starter `Home.md` and `_Sidebar.md` | written only when missing | not written (a wiki exists) |
| OpenSpec blocks | offered | offered; their wording applies only when Writing-The-Docs has a Sorting section |
| Workflows, publisher, hook | offered | offered; they run whichever checker the project has |

The OpenSpec blocks are worded conditionally instead of being gated, because their four blocks are one write that also carries unrelated fixes. A rule that is idle until the standard page has a Sorting section costs nothing.

A declined migration is reported as `wiki sort: skipped (declined)`, and each gated part as `skipped` with the reason "wiki not sorted" in the follow-up lines.

### D9. Report field

The report gains `wiki sort` right after the host fields. Its values are `unchanged` (already sorted, or no pages), `replaced` (migrated) and `skipped (declined)`.

### D10. Archive placement left to change 2

The new Home headings are `User guide` and `Contributing`. `/jois-code:archive` looks for a heading that starts with `Using`, so in a sorted project it falls back to its sibling rule. It also still writes three-page topic folders, which the new checker rejects. The user chose to leave both to change 2, which rewrites archive's placement anyway. The proposal's Impact says not to reinstall the toolkit in a sorted story-to-code project before change 2 lands.

### D11. The contributing command

`/jois-init:contributing` keeps its Home rule (after the last link of the `## Contributing` section, else directly under that heading). Its sidebar rule changes: after the last link to a page directly in the contributing folder, else directly under the sidebar's `**Contributing**` line, else after the last link line of the file. Without this, the first contributor page in a sorted starter would land after the root block and fail the new checker.

## Risks / Trade-offs

- [A project updates the checker by hand without migrating] → The command never offers the new checker to an unsorted wiki, and the checker's failure lines name the Sorting section of Writing-The-Docs, so a person who copies it by hand learns why it fails.
- [The model's move map puts a page in the wrong audience] → The map is shown as a table before the one question, and a no changes nothing. A wrong place found later is fixed with an ordinary `git mv` and the checker.
- [Published wiki names change, so old wiki links break] → The setup notes say so whenever a migration ran. The in-repo links are all rewritten, so only external bookmarks are affected.
- [The Home rebuild moves a prose line to a surprising section] → The diff shows every moved line before the question. Prose goes to the folder that received most of its old section's pages, so it usually stays beside the pages it talks about.
- [Story-to-code projects with topic folders break when archive writes into them before change 2] → Stated in the proposal's Impact. Change 2 is next in issue #205.
- [The strict checker rejects a valid layout we did not foresee, such as a project with no contributor docs] → Every audience folder is optional. Only the presence of a page outside the tree fails, so a project with only `user-guide/` pages passes.

## Migration Plan

Change 1 ships the templates and the command. Nothing in this repo moves. This repo's own checker, docs standard block and routing block stay on the old version, so this repo's checks pass throughout. Its four OpenSpec blocks are updated to the new templates, because a test pins them, and their wording is idle until the standard page has a Sorting section.

Change 3 then runs the new `/jois-init:docs` here, which is the first real migration. Rollback for a project is `git revert` of the migration commit, because the script moves with `git mv` and changes only tracked files.
