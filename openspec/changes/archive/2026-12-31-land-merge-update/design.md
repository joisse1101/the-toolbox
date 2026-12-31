# Design

## Context

`land` is one markdown file of steps that Claude follows with `git`, `gh` and `glab`. A command ships no script of its own, so each step is a short git call. See proposal.md for the motivation.

A squash merge puts a merged request's changes on the default branch as one new commit. The branch above still holds the original commits, so a plain `git merge` can see the same change on both sides and conflict wherever the upper branch edited those lines again.

## Goals / Non-Goals

**Goals:**

- One update method that works whether or not a branch holds merge commits.
- A push that git itself refuses when the remote moved.

**Non-Goals:**

- Changing the rebase of `/jois-git:update-pr` or the text of the shared `## Old base` section, which `check_toolkit.py` keeps identical in both files.
- Resolving conflicts. The change `land-docs-conflicts` adds that.

## Decisions

### Merge with a chosen starting point

The names below are the ones the command uses:

- `<old-head>` is `git rev-parse origin/<branch>`.
- `<old-base>` comes from the `## Old base` section, unchanged.
- `<fork>` is `git merge-base <old-head> origin/<default>`, the newest default-branch commit the branch holds.
- `<start>` is what the branch started from: the old base plus everything of the default branch that it holds.

The steps for one request are:

1. Find `<start>`. When `git merge-base --is-ancestor <fork> <old-base>` succeeds, it is `<old-base>`. Otherwise run `git merge-tree --write-tree <old-base> <fork>` and turn the tree into a commit with `git commit-tree <tree> -p <old-base> -p <fork> -m "start"`.
2. Run `git merge-tree --write-tree --merge-base=<start> <old-head> origin/<default>`. Exit code 0 gives the new tree, and 1 means a conflict.
3. Run `git commit-tree <new-tree> -p <old-head> -p origin/<default> -m "Merge branch '<default>' into <branch>"`. The result is `<new-head>`.

With `<start>` as the common starting point, the default branch's side holds only what is new there, because the squashed copy equals what `<start>` already holds. That is why the squash causes no conflict.

### When the start cannot be built

Step 1 conflicts when the default branch was merged into each branch of the stack separately and the solved conflict lies in the merged request's lines. The solution is then only in merge commits above `<old-base>`. The merged request has such a commit too, and it holds exactly what `<start>` should hold, so the command uses it:

1. Keep the tree that step 1 wrote, `<conflict-tree>`, and the list of files that conflicted. `git merge-tree --write-tree --name-only` prints both.
2. Take the oldest commit of the merged request that holds both `<old-base>` and `<fork>`. List the candidates with `git rev-list --topo-order --reverse --ancestry-path <old-base>..<last-head>` and use the first for which `git merge-base --is-ancestor <fork> <commit>` succeeds.
3. Check that the commit is only that merge: `git diff --name-only <conflict-tree> <commit>` lists no file outside the conflicting ones.
4. Check that this request solved the conflict the same way: `git diff --quiet <commit> <old-head> -- <conflicting files>` succeeds.
5. Use the commit as `<start>` and go on with step 2 of the merge above.

When there is no such commit, or a check fails, the request stops as a conflict and nothing is published.

A review fix made after that commit is new on the default branch's side, so the update keeps it, also when the fix takes a change back. A plain merge compared with `<last-head>` was tried first and rejected: when a fix took a change back, the plain merge brought the change back, and the comparison called the result unchanged. Check 3 keeps out a fix that was hidden in the merge commit, and check 4 keeps out two different solutions. Check 4 also stops a request that edits a conflicting file itself. That stops once too often, but drops nothing.

### Why a merge and not a rebase

A rebase was rejected because it drops merge commits with the conflict fixes in them, needs a force-push, and leaves every branch above on commits that no longer exist. A plain `git merge` was rejected because it conflicts with the squashed copy. `git merge -s ours` was rejected because it silently ignores everything else that is new on the default branch.

### Trace check stays

A commit below `<old-base>` that belongs to no merged request would vanish from the merged result, because the default branch lacks it and the merge reads that as a deletion. The own-changes check cannot see it. The existing trace rule of the `## Old base` section catches it, so it stays mandatory.

### Compare changed lines, not commits

Before is the diff from `<start>` to `<old-head>`. After is the diff from `origin/<default>` to `<new-head>`. Each goes through:

`git diff --no-ext-diff --no-color --no-renames --binary --full-index -U0 <from> <to> | git patch-id --verbatim`

`patch-id` hashes the changed lines per file and ignores line numbers. `-U0` leaves out the lines around a change, so a neighbouring edit on the default branch does not count. `--verbatim` keeps whitespace, which matters in Python and YAML. The first field of each output is compared, and an empty output is never unchanged.

### Base first, then a plain push

The base changes before the push, as today, because a push while the request still conflicts with its old base can start no CI run. The push is `git push origin <new-head>:refs/heads/<branch>`. Git refuses it when the remote is no longer an ancestor, so no lease is needed. A refused push puts the base back.

### Local branches

`git branch -f <branch> <new-head>` runs only when the local branch was at `<old-head>`. Git refuses it for a branch that is checked out in any worktree, and the command then names `git pull --ff-only`. A local branch with commits the remote lacks stops the request, as today. A local branch that is only behind does not.

No step switches branches, so the step that returns to the first branch goes away, and so does the stop on a dirty working tree. The fast-forward of a checked-out default branch is left to git, which refuses it when it would overwrite an edit. The command then says so.

### Hook

The push part of the hook looks only at the text from `git push` to the next `;`, `&`, `|` or line break, and a line break appears as `\n` in the hook's JSON input. The short flags `-f` and `-d` are matched with their case, through `(?-i:...)`, which PowerShell and Python both read. The lease exception is removed. The merge part stays identical to the one in update-pr, because a test compares them.

## Risks / Trade-offs

- [The method is untested on a real stack] → The first task group builds a mock stack with merge commits and solved conflicts, and later groups start only when it passes.
- [`git merge-tree --write-tree --merge-base` needs Git 2.40, and `patch-id --verbatim` needs 2.39] → The command checks `git version` first and stops with that reason.
- [A request's branch gains a merge commit, which its page lists] → The squash merge drops it, and the page's changes show only the request's own.
- [An old installed copy of the commit rule still asks for the word] → The docs say to reinstall the command and the rule together.
