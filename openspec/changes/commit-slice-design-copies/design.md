# Design

## Context

The files table in `viewer/shared/skill-support/plans-files.ts` drives the printed `.gitignore` block. A folder row (a path ending in `/`) is never re-included today, so `designs/` stays ignored by the `slices/*/*` line. Plan's commit step stages three files, and `jois-story-plan/SKILL.md` says the folder is git-ignored. Validate's throwaway checkout is made from a commit, so it lacks any file git does not track. See proposal.md for the motivation. Archive's cleanup deletes the folder after the PR merges, so the merged code is then the only current source of truth for the screens.

## Goals / Non-Goals

**Goals:**
- Clean bundled copies reach git with the plan and are deleted by archive cleanup after the PR merges.
- No artifact link or raw canvas markup can be committed by this path.

**Non-Goals:**
- Removing the copies from git history after cleanup.
- Any change to archive cleanup, which already commits deletions of tracked files.

## Decisions

### D1. A folder row can be committed

`kept()` in `plans-files.ts` currently excludes every folder row. It changes so that a folder row whose lifecycle includes `committed` is re-included with `!<base>/*/slices/*/designs/`. Its contents then need no line, because the `slices/*/*` line matches only direct children of the slice folder. Alternative: list each file in the block. Rejected, because the file names are not known when the block is printed.

### D2. Only clean copies are committed, by an ignore line

The bundler writes a flagged board as `<stem>.dc.html`, and plan's step 4 saves raw boards under that name too. The block gets one more line, `<base>/*/slices/*/designs/*.dc.html`, placed after the re-include. A `.dc.html` copy is then ignored by git itself, so a later `git add` of the folder cannot pick it up. Alternative: have plan skip those files only when staging. Rejected, because a hand-run `git add` would still commit a link. The ignore line is the guard, and plan's staging by explicit path is the second layer.

### D3. Plan stages by explicit path from the folder's listing

On "Yes, commit" plan lists `designs/` and stages each file that is not `*.dc.html`. For a copy that `write-diagram.mjs` pruned and git tracks, plan stages the deletion with `git add -u -- <folder>` limited to that folder, which stages deletions and changes of tracked files only. Alternative: `git add <folder>`. Rejected, because the rules forbid broad staging and it would ignore the explicit-path rule.

### D4. An older ignore block is reported, not fixed

`init-plans.mjs` only prints the block and nothing checks an outdated one, so plan runs `git check-ignore <slice>/designs/<first file>` before staging. When git ignores it, plan commits the three plan files as before, says the block is older and prints the line to add. It never edits `.gitignore`.

### D5. Validate reads copies in the checkout when it can

The slice read script reports a copy's absolute path in the main checkout. Validate keeps that path, and uses the same file under the throwaway checkout instead when the tested commit tracks it. This is an assumption to confirm during apply: a copy committed after the tested commit is only in the main checkout, so the fallback stays.

### D6. Task-applier rule narrows

The rule changes to forbid placing an artboard file or screenshot in the repo outside the slice's `designs/` folder, because the folder is now a tracked place for them.

## Risks / Trade-offs

- A flagged copy committed by hand before this change, or under a name other than `.dc.html` → plan's commit step names the files it stages, and the bundle test pins the `.dc.html` naming.
- Copies stay in git history after cleanup → accepted, and stated in the proposal.
- An older `.gitignore` block silently ignores `designs/` → D4 reports it every time plan commits.
