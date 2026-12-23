# Design

## Context

See proposal.md for the motivation. The facts that shape the approach:

- Slice folders are found in two ways. Scripts of the plan skill go through `slicePath` and `listSlices` in `read-diagrams.mjs`, except the queue reader, which builds paths of git branches itself. The commands use Glob patterns such as `**/<backlog>/slices/<slice>/source.json`.
- The `.gitignore` block that projects copy ignores everything two levels under `slices/` except named files, so `slices/archived/<slice>/ARCHIVED.md` is ignored in every project today.
- `ARCHIVED.md` can hold links to wiki pages, written relative to the slice folder. The new folder is one level deeper.
- Archive runs on the feature branch before the PR, and triage may restore the slice after it.
- The installed commands and the installed plan skill can be of different versions.

## Goals / Non-Goals

**Goals:**

- One place in the scripts decides where a slice is.
- A slice is never lost from git by a move, and no half-moved state needs repair by hand.

**Non-Goals:**

- No change to the viewer, which does not read slices.
- No change to `ARCHIVED.md` beyond its links.
- No automatic move of older records, and no edit of a project's `.gitignore`.
- The sample's recorded `archived` stage stays as it is. It holds a record in `slices/streaks/`, which remains a valid layout, and recording it again costs model tokens.

## Decisions

### A subfolder of `slices/`, not a prefix or a sibling folder

The user chose `slices/archived/`. A prefix `x-` needs no `.gitignore` change, but it alters the folder's name, so every lookup by name must strip it. A sibling folder `<backlog>/archived/` keeps link depth but gives each search a second root. With the subfolder, one pattern, `slices/**/`, covers both places.

### One module knows the two places

A new `slice-folders.mjs` in the plan skill holds the reserved name, the lookup, the list and the move. `read-diagrams.mjs` keeps exporting `slicePath` and `listSlices` and takes them from there, so its importers change little.

The lookup answers the folder that exists, the open path when neither exists (a new slice), and an error when both exist. It never prefers one of two copies, because after a bad merge either could be the newer.

The queue reader reads git trees, not folders. Its path pattern accepts an optional `archived/`, and for each branch it asks for both paths and takes the one that exists. Keys stay `<backlog>/<slice>`, so ordering and `Depends on:` need no change.

### A separate move script

`move-archived-slices.mjs <backlog> [<slice>] [--check]` serves archive (one slice) and the one-time move (no slice). Putting the move inside `remove-working-files.mjs` was the alternative. It was rejected because an older archive command would then move slices without staging the move.

The script checks in this order: the slice is reduced, the target is free, git would hide nothing. It then renames the folder in one step and rewrites the links. If writing the links fails, it renames the folder back. It exits 0 when a slice was moved or left for a stated reason, and 1 on an error.

### The git check compares before and after

For each file in the folder that `git check-ignore` does not report now, the script asks about the new path. A project that ignores its whole data folder therefore still gets the move, and a project with the older block does not lose its record. Outside a git repository nothing can be hidden, so the check is skipped.

### Links are computed, not patched

Each relative Markdown link outside code is resolved against the old folder and written again relative to the new one. Adding or removing one `../` was the simpler option, but it is wrong for a link to a neighbouring slice. The file's line endings are kept.

### Restore and redraw move the slice back

`remove-working-files.mjs --restore` checks that a backup exists, moves the folder back, then restores. `write-diagram.mjs` moves an archived slice back before it writes. In both cases the slice is open work again and belongs in the open list.

Restoring in place, inside `slices/archived/`, would avoid an uncommitted move while a review fix is under way. It was rejected because the listing would then show unfinished work as finished, which is the problem this change solves. The cost is that apply must accept changes in both folders of its slice as its own.

### Archive judges an unchanged rerun after the move

Today a rerun counts as unchanged only when git shows no change on the record. After a restore, the record sits at the open path while the commit holds it at the archived path, so git always shows a change. The check before the delete therefore covers the wiki pages only. After the delete and the move, archive runs `git status` on both slice folders: no output means nothing to commit, and any output goes to the commit step.

### Commands use one glob for both places

`**/<backlog>/slices/**/<slice>/source.json` replaces `**/<backlog>/slices/<slice>/source.json`, because `**` also matches no folder. A list uses `**/slices/**/source.json`. The write permissions `**/slices/*/…` stay, because every command writes only to an open slice.

`/jois-code:archive` looks for the move script before it runs it. When it is missing, the record is committed in `slices/<slice>/` and the reply says the plan skill is out of date.

### `.gitignore` block

`PLANS_FILES` gets two rows, `slices/archived/<slice>/ARCHIVED.md` and `slices/archived/<slice>/source.json`. The block gets the same four kinds of line for the deeper level, after the lines for `slices/*/*`, because a later line wins:

```
!.plans/*/slices/archived/*/
.plans/*/slices/archived/*/*
!.plans/*/slices/archived/*/ARCHIVED.md
!.plans/*/slices/archived/*/source.json
```

## Risks / Trade-offs

- [A command file keeps an old one-place pattern] → A test reads every command and guideline and fails on a slice pattern that misses `slices/archived/`, with a short list of allowed write permissions.
- [An older installed plan skill lists `archived` as a broken slice] → Only the display is wrong and nothing is written. The wiki says to reinstall before the one-time move.
- [A project already has a slice named `archived`] → The move script stops when `slices/archived/` itself holds `source.json` or `tasks.md`, and says to rename that slice first.
- [Windows refuses the rename because a file is open] → The slice stays archived in place, and the script can be run again later.
- [A build branch opened before the one-time move changes a slice that moved on the default branch] → Only reduced slices move, and an open branch rarely edits one. If both folders appear after a merge, the scripts stop and name both.

## Migration Plan

1. Merge, then the user reinstalls the plan skill and the `jois-code` and `jois-git` commands.
2. In each project, the user runs `print-gitignore.mjs` and replaces the planner block in `.gitignore`.
3. The user runs `move-archived-slices.mjs <backlog> --check`, then without `--check`, and commits the result.

To go back, move the folders to `slices/` with git and reinstall the earlier version. Skipping steps 2 and 3 is safe: older records keep working where they are.
