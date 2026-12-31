# Design

## Context

`land-merge-update` builds each update with `git merge-tree` and never touches the working tree. On a conflict that change stops. `git merge-tree` still writes a tree then, with conflict markers in the files, and lists the conflicting files.

## Goals / Non-Goals

**Goals:**

- Reuse the merge, the own-changes check and the publishing of `land-merge-update` for every request.

**Non-Goals:**

- Running the project's test suite. A code conflict waits for the user instead.
- Updating a standalone request that is only behind. It merges as it is, and a push would only start CI again.

## Decisions

### Standalone requests

A request based on the default branch that the existing marking rules did not mark is tested with `git merge-tree --write-tree origin/<default> origin/<branch>`. Exit code 1 marks it. Its `<start>` is `git merge-base <old-head> origin/<default>`, so the old-base rules and the trace check do not apply, and its base needs no change.

All conflicting standalone requests are updated in one run, because nothing says which one the user merges next.

### Where a conflict is resolved

1. Check that git ignores the folder with `git check-ignore -q .scratch/land`.
2. Read the conflicting paths with `git merge-tree --write-tree --name-only --merge-base=<start> <old-head> origin/<default>`. The first line is the tree, the paths follow up to the first empty line, and the messages after it name the kind of each conflict. Only a `CONFLICT (content)` or `CONFLICT (add/add)` can be resolved as docs.
3. Turn that tree into a temporary commit with `git commit-tree`, and check it out with `git worktree add --detach .scratch/land/<number> <commit>`.
4. Edit the marked places, and stage each file by explicit path.
5. `git -C .scratch/land/<number> write-tree` gives the final tree. `git commit-tree` with the parents `<old-head>` and `origin/<default>` makes `<new-head>`, so the temporary commit with the markers never enters the branch.
6. Remove the worktree with `git worktree remove --force .scratch/land/<number>`. Only this command writes there, so the force loses nothing of the user's.

A plain `git merge` in a worktree was rejected, because it cannot take `<start>` as the starting point and would bring back the conflicts with the squashed copy.

### Pages that two branches solved differently

`land-merge-update` stops when it takes the merged request's own merge as `<start>` and check 4 fails, meaning this request holds another version of a conflicting file. With docs pages this is common, because each branch adds its own entry to the same page. When check 3 passes and every conflicting file is a docs page, the command uses that commit as `<start>` all the same and adds those pages to the pages to resolve, also when the merge itself leaves no marker in them. It then compares each page with the version on the default branch and with the one in `<old-head>`, and keeps the content of both. Without that comparison a page could lose an entry in silence, because the merge reads a missing entry as a deletion.

When one of the files is code, the same start is used, but the request waits for the word with a proposed fix, as every code conflict does. When check 3 fails, the request stops as before.

### What may be resolved without asking

The user chose: docs without asking, code only with the word. Docs pages are named by folder, because in some projects markdown files are instructions that a tool runs, such as commands, skills and `CLAUDE.md`. An error there changes behaviour. The user's own settings decide nothing here, so the list is fixed in the command.

A docs conflict keeps the content of both sides. When both sides changed the same statement to say different things, keeping both would leave a contradiction, so the command asks.

### Check after a resolution

The own-changes check runs with the conflicting pages left out, through `':(exclude)<path>'` for each. Both sides may then be empty, because a request can consist of that page alone. Empty on both sides counts as unchanged only when at least one page was left out.

After that, no conflict marker may be left in a resolved page (`git diff --check origin/<default> <new-head> -- <pages>`, where only a line that says `leftover conflict marker` counts), and the docs check runs in the temporary worktree. Its command comes from the project's own documents, such as `CLAUDE.md` or a contributing page. A Python check that needs only the standard library runs as it is. A check that cannot start there because packages are missing counts as failed, so the request waits for the word.

### A request that waits for the word

The proposed fix is shown and the worktree is removed. After the word the command repeats the steps with the agreed fix, so nothing has to survive between two turns.

## Risks / Trade-offs

- [A resolved page reads badly although the check passes] → The summary names each page and what was kept, and the user still reviews and merges.
- [Every merge can bring the other standalone requests into conflict again] → Each is updated again in the next run. This costs a push per request, which the user accepted by asking for every next request.
- [A stopped session leaves a worktree behind] → The command removes a leftover `.scratch/land/<number>` before it creates one.
