# Design

## Context

The repo's wiki has 23 pages: four at the root besides Home and the sidebar, eight under `wiki/toolkit/`, seven under `wiki/viewer/` (four in `architecture/`), and three already in `wiki/contributing/`. `/jois-init:docs` step 2 sorts such a wiki with `toolkit/skills/jois-init-docs-templates/migrate/sort_wiki.py`, from a move map that the user approves. `scripts/check_docs.py` is an older copy of the template's checker. It lacks the sorting check and the sorted routing rule; nothing else in it differs.

## Goals / Non-Goals

**Goals:**

- Sort the wiki with the command's own migration, so the change also tests that flow on a real wiki.
- Leave every commit passing `python scripts/check_docs.py`.

**Non-Goals:**

- Rewriting page content. Pages move; only their links change.
- Splitting a page into a user page and a contributor page. `/jois-code:archive` does that for new topics only.
- Editing `openspec/changes/archive/**`, which is history.

## Decisions

### D1: Run `/jois-init:docs` by path from this worktree

The session follows `toolkit/commands/jois-init/docs.md` from the worktree, with `<templates>` set to `toolkit/skills/jois-init-docs-templates/`. This tests the edited command without reinstalling the global toolkit, which would write to `~/.claude`. The user chose this.

### D2: The move map

The map follows the agreed defaults. A page goes to `user-guide/` when a reader uses a tool with it, and to `contributing/` when a reader changes the repo with it. The component folder is `viewer` or `toolkit`, and the viewer's `architecture` layer folder is kept. The user chose `user-guide/toolkit/` for Install, Rules and Task Recipes, because a toolkit user reads them to install it, see which rules load and pick a command.

| Old path (under `wiki/`) | New path (under `wiki/`) |
| --- | --- |
| `Story-To-Code.md` | `user-guide/Story-To-Code.md` |
| `viewer/Viewer-Guide.md` | `user-guide/viewer/Viewer-Guide.md` |
| `viewer/User-Flows.md` | `user-guide/viewer/User-Flows.md` |
| `viewer/Story-Skills.md` | `user-guide/viewer/Story-Skills.md` |
| `viewer/architecture/Logic-Layer.md` | `contributing/viewer/architecture/Logic-Layer.md` |
| `viewer/architecture/Portal.md` | `contributing/viewer/architecture/Portal.md` |
| `viewer/architecture/Data-Folder.md` | `contributing/viewer/architecture/Data-Folder.md` |
| `viewer/architecture/Story-Skills-Internals.md` | `contributing/viewer/architecture/Story-Skills-Internals.md` |
| `toolkit/Toolkit-Guide.md` | `user-guide/toolkit/Toolkit-Guide.md` |
| `toolkit/Install.md` | `user-guide/toolkit/Install.md` |
| `toolkit/Rules.md` | `user-guide/toolkit/Rules.md` |
| `toolkit/Task-Recipes.md` | `user-guide/toolkit/Task-Recipes.md` |
| `toolkit/Command-Details.md` | `contributing/toolkit/Command-Details.md` |
| `toolkit/Task-Agent.md` | `contributing/toolkit/Task-Agent.md` |
| `toolkit/Docs-Setup.md` | `contributing/toolkit/Docs-Setup.md` |
| `toolkit/Benchmark.md` | `contributing/toolkit/Benchmark.md` |
| `Workflow.md` | `contributing/Workflow.md` |

The three pages already in `wiki/contributing/` stay. The routing row the map adds is for `wiki/contributing/toolkit/`, linking Command Details; the existing rows already link a page under `user-guide/`, `contributing/` and `contributing/viewer/`.

### D3: Two commits, each passing the check

The checker swap goes first. It is safe on the unsorted wiki, because a full run sorts only when the wiki declares sorting. The migration goes second, in one commit: the Sorting section, the moves, the rewritten links, the rebuilt Home and sidebar, the routing row and the hand fixes. Adding the Sorting section without the moves would leave a commit that fails the check.

### D4: Paths outside the wiki

`sort_wiki.py` rewrites markdown links in tracked markdown files and warns about inline-code folder paths it will not rewrite. Old paths in other files (a `.ts` comment, skill text that names a page) are fixed by hand in the migration commit. Test fixtures that use `wiki/Workflow.md` or `wiki/viewer/` as made-up data are left alone, because they do not point at this repo's pages. Spec examples in `openspec/specs/` are left alone for the same reason.

## Risks / Trade-offs

- [The GitHub wiki copy changes page names] → The builder joins a page's folders into its flat name, so all 17 moved pages get new published names. The publisher syncs with `rsync --delete`, so the old names are removed rather than left as orphans. Bookmarks and outside links to the old names break; no file in the repo links the published wiki by URL.
- [PR #211 merges after this branch was cut] → The stack is rebased with `git rebase --onto` when #211 merges; its only wiki edit is in `Command-Details.md`, which git follows through the rename.
- [A link the script misses] → The full docs check runs after the move and fails on any broken link under `wiki/` or in a `CLAUDE.md`; a grep for the old paths covers the other files.
