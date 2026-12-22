# Design

## Context

`toolkit/commands/jois-code/run.md` is a prompt file with a slice form and a change form. The change form drives OpenSpec's apply, verify and archive stages from the main session and keeps all its state in the change folder. It never commits, because the stages do. See proposal.md - Why.

## Goals / Non-Goals

**Goals:** reuse the change form unchanged for each change, keep every state in git so a rerun resumes, and never let one change's work reach another change's branch.

**Non-Goals:** running changes in parallel, opening or restacking PRs, writing `Depends on:` lines (the later take-it-away change does that), and several slices in one run.

## Decisions

### One section in run.md that wraps the change form
The new form is "The changes form": find names, check all, order, confirm, then for each change prepare its branch, follow the change form, and isolate it if it stops. A second command file would repeat the change form's loop. The cost is a longer `run.md`.

### One checkout, switching branches
The stages run in the main session against the current folder. A worktree per change would isolate better, but each needs its own dependency install and the session would have to move between folders.

### A work-in-progress commit isolates a blocked change
The user chose this over a tagged stash, whose list is shared by all worktrees and must be restored by hand, and over ending the whole run, which one half-done task would trigger. The commit is local, never pushed by the run, and named in the summary so the user can reword or squash it before a PR.

### Change folders are restored from the starting branch
`/opsx:propose` leaves folders untracked, and they follow `git switch`. Folders already committed on another branch do not, so the run notes the starting branch and uses `git restore --source=<start> --worktree -- openspec/changes/<name>`. Branching every change from the starting branch was rejected: each PR would carry that branch's other commits.

### Stacking uses one parent
A branch has one starting point. With two or more unmerged dependencies, one dependency branch must already contain the others (`git merge-base --is-ancestor`). Otherwise the run stops before it starts and says to add a `Depends on:` line between them. Merging the dependency branches was rejected, because it puts merge commits into a PR.

A reused `feat/<name>` must still contain its dependency branches. When it does not, the change is blocked and the run says to rebase it.

### State comes from the branches
For each name the run looks at `feat/<name>` first, then the working tree, then `main`. Archived on `main` means merged and nothing to do. Archived on `feat/<name>` with a tip that is not a `wip` commit means done. No separate run file is written, so a blocked change is simply tried again on a rerun.

### One confirmation
The order comes from the proposals, so the user sees it once before any branch is made. The take-it-away change decides whether its own checkpoint replaces this question.

## Risks / Trade-offs

- [Independent branches edit the same spec or file] → the order question names shared delta specs. Other shared files surface only when the PRs merge.
- [Apply's commit guidance reads another untracked change folder as an unrelated file and commits nothing] → the change then ends with uncommitted edits and is blocked, so nothing leaks. The live test in tasks.md checks this case.
- [The work-in-progress commit holds something that should not be committed] → the run requires a clean start, so only the change's own work is there, and a hook that refuses the commit ends the run.
- [`Bash(git commit:*)` in `allowed-tools` lets the command commit without a prompt] → needed for an unattended run; the file text limits it to the one commit, and pushing stays impossible.
- [A long run is compacted] → the branches hold the state. Verify warnings from before the compaction are reported as not recorded.
- [`jois-git:write-pr` on a stacked branch] → assumed to group the whole stack into stacked PRs, as its grouping steps say. Not tried. The summary says to run it on the top branch of a stack.

## Migration Plan

Install the run command and the commit rule together with `Install-Toolkit.ps1`. Rolling back means reinstalling the earlier copies. `wip` commits already made stay on local branches.
