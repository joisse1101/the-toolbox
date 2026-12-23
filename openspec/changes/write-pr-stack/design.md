# Design

## Context

See proposal.md for the reason. `toolkit/commands/jois-git/write-pr.md` is one file of instructions with no script. It already handles both hosts through its Calls table, keeps the branch of a stacked base on GitLab and prints the merge order. Its steps assume one branch: step 1 stops when that branch has an open PR, step 3 groups its commits by concern, and step 8 may create new branches with `git cherry-pick`. Result files are read from the working tree.

The wiki page Command Details records as an assumption that running it on the top of a stack gives stacked PRs. Nobody tested that, and step 3 does not promise that the existing branches are kept.

## Goals / Non-Goals

**Goals:**

- Reuse the host table, body template, verification rules, hook and summary unchanged.
- Need no checkout of any branch that is only read or pushed.

**Non-Goals:**

- Changing how one branch is grouped by concern.
- Updating open PRs, which stays with `update-pr` and `land`.
- Deciding whether a slice is finished. The caller names the branches.

## Decisions

### A section of write-pr, not a new command

Stack mode is a "Stack mode" section that replaces steps 1 to 3 and the branch creation of step 8. A separate command would need a third copy of the body template and the verification rules, which `check_toolkit.py` already has to keep equal in two files.

### The stack is worked out from git

A local branch counts as unmerged when its tip is not in `origin/<base>` and it is not the last head commit of a merged PR. Its base is the unmerged branch, other than itself, whose tip it contains and that is ahead of the default branch by the most commits. This needs only `git for-each-ref`, `git merge-base --is-ancestor` and `git rev-list --count`. Two branches at the same commit cannot be ordered, so the command names both and stops.

A file that records the stack was rejected, because it could disagree with the branches.

### Commits and files are read per branch

Every range is `<base>..<branch>` in place of `origin/<base>..HEAD`. Files are listed with `git ls-tree -r --name-only <branch>` and read with `git show <tip>:<path>`, where `<tip>` is the commit id of the branch. Git Bash on Windows rewrites `feat/a:.plans/x` as a path and the call fails, but leaves a commit id alone (checked on 2026-12-23). A slice or change belongs to a PR when `git diff --name-only <base>...<branch>` touches its folder. A git-ignored result file is read from the worktree that has the branch checked out, when there is one. An archived slice needs none, because its record is tracked.

### Moving an unpublished branch

The method is the one `land` uses: `git rebase --onto <target> <old-base> <branch>`, then `git range-diff`, with every pair `=` as the condition for going on. The old base is the last head commit of the merged PR. It is fetched once when missing.

It happens after the word, because it changes a local branch. The presentation names each branch that will move. On a conflict or a changed pair the branch goes back to its noted old tip. Only branches that `git branch -r --contains <tip>` does not list are moved, so no force-push is ever needed and the rule against rewriting pushed history holds.

A branch that is checked out in another worktree cannot be moved. It is held back, and the worktree is named.

Opening the PR without moving it was rejected: after a squash merge the PR would show the merged commits again and would probably conflict.

### Pushing

Each branch is pushed with `git push -u origin <branch>`, with no switch. A refused push stops the stack above it. On GitLab each request that another is based on gets `--remove-source-branch=false`, as the current text says.

## Risks / Trade-offs

- [A moved branch was tested before the move] → The body says so. The commits are unchanged, but their new base was not tested together with them, so the host's checks are the next evidence.
- [Many long bodies in one message are hard to read] → The message starts with a table of the stack: order, head, base, size and warnings.
- [Large PRs] → A branch over about 400 changed lines is flagged as now, but not split.
- [The wrong base is chosen for an unusual branch shape] → The base is shown before the word, and tests with real git cover a chain, a fork and an independent branch.

## Migration Plan

Reinstall with `Install-Toolkit.ps1 -Command jois-git` after the merge. That writes to the user's global folder, so the user runs it. To go back, reinstall the older version.
