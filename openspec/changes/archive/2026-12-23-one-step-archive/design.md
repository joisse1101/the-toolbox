# Design

## Context

See proposal.md for the motivation. Today `archive.md` has a Cleanup mode that runs `remove-working-files.mjs` after the merge, and `land.md` step 9 starts it. Four things read a slice's working files after archive runs: `write-pr` and `update-pr` (decisions, scope, test results), `run` (which stage is next), `triage` (stories and test verdicts) and `apply` fix mode (tasks).

## Goals / Non-Goals

**Goals:** one archive step before the PR, with the post-review flow (triage, fix, validate, archive, update-pr) still working on the same machine.

**Non-Goals:** changing apply, validate or the wiki-writing steps of archive, or keeping a backup that survives a new clone.

## Decisions

### The backup lives in git's common folder

The script copies the files to `<git common dir>/jois-slice-backups/<backlog>/<slice>/` before it deletes them. Git never tracks or pushes that folder, it needs no `.gitignore` line, and all worktrees of a repository share it, so removing a worktree does not lose it.

`.scratch/` was rejected because a user's project may not ignore it, and it goes with the worktree. Restoring from git history was rejected because plan files are often untracked. Moving the files to another folder inside `.plans/` was rejected because they would still need an ignore rule and would look like leftovers.

### The script owns backup, delete and restore

`remove-working-files.mjs` backs up and then deletes in one call, so no command can delete without a backup. When the copy fails, or the folder is in no git repository, it deletes nothing. The backup copies over what is there and never removes an older file from it, so a second run with fewer files cannot lose the fuller set. `--restore` writes only files that are missing from the slice folder, so it cannot overwrite a redrawn plan.

The file keeps its name, because installed commands and `allowed-tools` patterns name it.

### Archive deletes after the record is written

The delete is the last thing before the commit: after the docs check passes and `ARCHIVED.md` is read back. A refused page or failed check therefore leaves every file in place. A rerun that changes nothing still removes restored files.

### ARCHIVED.md carries what the PR needs

It gains `## Scope` (the same in and out rules the PR body uses today), `## Decisions made without review` (the bullets of `decisions.md`, verbatim) and, under Validation, the commands and pages of the evidence column. The PR commands read the working files when present and these sections otherwise. `ARCHIVED.md` is tracked, so this also works for a teammate.

Running `write-pr` before the delete was rejected, because a run stopped between archive and PR would leave the two-step problem in place.

### Triage restores, then puts back

Triage restores before it reads `review-comments.md`, which may hold answers from an earlier round. It removes the files again when no entry is `open` or `proposed` and no reply waits for the confirmation word. Otherwise they stay for the fix, and the next archive removes them.

Only triage restores on its own. A fix before any PR comment needs the `--restore` command, which the wiki documents.

### The run treats a current record as ready for the PR

A reduced slice is ready when the tested commit in `ARCHIVED.md` is current. The run then starts `update-pr`, and falls back to `write-pr` when there is no open PR, so it needs no file to tell the two apart. A reduced slice with an older commit stops as it does today.

### Deleting the working files does not make the tests out of date

Archive's commit can delete tracked plan files after the tested commit. The currency rule in `apply`, `run`, `archive`, `write-pr` and `update-pr` therefore also ignores deletions of the slice's own working files and `designs/` copies, found with `git diff --name-only --diff-filter=D`. An edit to one of those files still counts as a change.

## Risks / Trade-offs

- [The backup is lost with the clone or on another machine] → triage says no backup exists and stops; the stories are still in the backlog and the record in `ARCHIVED.md`.
- [Restored files that git once tracked show as untracked] → triage removes them when done, and the next archive removes them otherwise.
- [Committed `designs/` copies vanish from the default branch after a squash merge] → the wiki stops saying they stay in git history; the backup holds them locally.
- [Backups pile up in the git folder] → each is a few text files; no automatic pruning.

## Migration Plan

Reinstall with `Install-Toolkit.ps1`. A slice archived before this change keeps its files until the user runs `node <jois-story-plan folder>/remove-working-files.mjs <backlog> <slice>` once. Rolling back means installing the previous version; a leftover backup folder is ignored.
