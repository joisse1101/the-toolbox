# Design

## Context

See proposal.md for the motivation. These constraints shape the approach:

- `write-pr.md` and `update-pr.md` are single files that must work when copied alone, so shared rules are copied and `toolkit/check_toolkit.py` compares the copies.
- `write-pr` never force-pushes. `update-pr` force-pushes only with a lease, after the word.
- A slice's `validation.md`, `review.md` and `ARCHIVED.md` hold the ID of the tested commit, and a rebase gives every commit a new ID.
- Stack mode already moves a branch whose base was squash-merged, but only after the word and with no test run.
- `/jois-git:land` already matches a rebased commit by author email, author date and subject.

## Goals / Non-Goals

**Goals:**

- One check per run of a PR command, in the last step that every flow shares.
- The user sees the state that will be pushed, with test results from that state, before they type the word.

**Non-Goals:**

- No check in archive, and no change to `/jois-git:land`, apply, archive or validate.
- No new validation after a rebase. Validation uses agents and a browser, so only the project's tests run again.
- No conflict resolution by the command.
- No test run for `update-pr`'s existing restack after a merged base. It still runs after the word, as today.
- No second check between the presentation and the word.

## Decisions

### The check sits in the PR commands, not in archive

Archive refuses a slice whose validation is out of date, so a rebase before it could force a full validation. Work with no plan has no archive stage at all. The PR commands are also the latest point, which leaves the default branch the least time to move again.

### A shared section "Sync with the default branch"

Both files get the same `## Sync with the default branch` section, placed between "Unarchived work" and "Host". It writes `<default>` for the default branch, and is added to `SHARED_PR_SECTIONS`. The steps call it right after the Unarchived work section: step 2 of `write-pr`, step 4 of `update-pr`. After a rebase the step reads the commits and the size again, because the IDs changed.

The section runs these checks in order:

1. `git merge-base --is-ancestor origin/<default> HEAD` succeeds: up to date, stop here.
2. A reason to leave the branch alone holds: warn and go on.
   - The current branch is `<default>`. Its commits go to new branches cut from `origin/<default>` anyway.
   - `git rev-list --merges origin/<default>..HEAD` prints a commit, because a rebase would drop the merge.
   - Another local branch contains the tip and has commits of its own (`git branch --contains HEAD`, leaving out branches at the same commit).
   - An open PR has this branch as its base.
   - In `write-pr` only: the branch is on the remote (`git ls-remote --heads origin <branch>`, and `git branch -r --contains` of its oldest own commit).
3. `git status --porcelain --untracked-files=no` prints a line: stop and name the files.
4. Find the old base. Take the last head commit of each of the user's merged requests into `<default>` that is an ancestor of `HEAD` and not of `origin/<default>`, and use the one nearest the tip. With none, use `git merge-base HEAD origin/<default>`.
5. Note the old tip, then run `git rebase --onto origin/<default> <old-base> <branch>`.
6. On a conflict, list the files with `git diff --name-only --diff-filter=U`, run `git rebase --abort` and stop.

`write-pr` and `update-pr` differ in one line of step 2, so the shared text names both commands instead of drifting apart.

A plain `git rebase` was considered for step 5. It would replay the commits of a squash-merged lower branch and conflict with them.

### The rebase happens before the word

The user must see test results of the state that will be pushed, so the rebase and the tests come first. For `write-pr` this rewrites only commits that no remote holds. For `update-pr` the local branch then differs from the PR's branch until the word. A throwaway checkout would avoid that, but it would need its own installed dependencies in every run.

### Update-pr recognises its own rebase

Today `update-pr` stops when the remote branch has commits the local one lacks. It now goes on when both hold:

- `git reflog show --format=%H <branch>` lists the remote tip, so the local branch once stood exactly there and nothing on the remote is unseen.
- `git range-diff` of the remote's own commits against the local ones shows no `<` pair, so no commit was dropped.

One test alone is not enough. The reflog also holds a tip whose last commit the user removed with a reset, and the range-diff alone cannot tell a rebased commit from one that somebody else amended. The presentation shows the range-diff, and the push uses the noted remote tip as its lease.

### Tests run without an offer

"Missing verification" loses its question and runs the documented commands. After a rebase it runs them whatever was recorded, and every earlier run counts as out of date. Commands for different directories are started side by side when neither writes files the other reads. When the new commits of `<default>` change a lock file or requirements file of a tested directory, or the dependencies are missing, the project's documented install runs first, inside the project folder only.

A failed run now stops the command before the word. Until now it did not block the PR, but then the user had agreed to the run and was present. A run that was cut off still does not block, because it says nothing about the code. A suite can outlast the shell's longest timeout (the toolkit's own took 20 minutes), so a run that goes on in the background is waited for and is not counted as cut off.

The commands run from the session itself, not through the `test-runner` agent, because `jois-git` can be installed without the agents.

### A recorded commit is matched to its copy

When the ancestor check of a record fails, the reader looks for the copy on the branch:

1. Read the record's line with `git log -1 --format="%ae|%at|%s" <commit>`. When the commit is not in the local repository, there is no copy.
2. Compare it with `git log --format="%H|%ae|%at|%s" <base ref>..HEAD`. Exactly one line may match.
3. Let `<n>` be `git rev-list --count <base ref>..<copy>`. Run `git range-diff <commit>~<n>..<commit> <copy>~<n>..<copy>`. Every pair must be `=`, and there must be `<n>` pairs.

The copy then takes the place of the recorded commit in the existing checks. Step 3 is needed because `git commit --amend` keeps the author date and subject, so an amended commit would pass step 2 with other code. Counting `<n>` commits back, instead of using the merge base, leaves out the commits of a squash-merged lower branch.

`git range-diff` also marks a commit as changed when only its neighbouring lines changed. The record is then out of date, which is correct: the code around the validated change is new.

The rule goes into "Sources of a bullet" of the shared Author Verification section and into the currency rule of `run.md`. Apply and archive keep the old rule, because both run before the PR stage.

Rewriting the ID in the record was rejected, because the record would then claim a test of a commit that nobody tested.

### Stack mode moves before the word

"Moving a branch" is widened: a stack is also moved when `origin/<default>` is not contained in its lowest branch, with `git merge-base` as the old base. All moves happen before the presentation, after the evidence was read from the old tips. A move is kept when every old commit has one new counterpart, so `=` and `!` pairs both count, and each `!` is named. Until now only `=` was accepted, because no test ran after the move and the user had already typed the word. Both are now different.

A held-back branch above a moved one moves too, so that it stays on its stack. When it cannot move, because another worktree has it checked out, the whole stack stays as it is, with a warning.

Tests run on each branch that no other branch of the stack is based on. Lower branches get a line that names the tested branch. The host's checks test each PR by itself.

## Risks / Trade-offs

- [The command waits for a test suite before it shows anything] → Runs that are still current are reused, and independent suites run side by side.
- [`update-pr` leaves the local branch rebased when the user walks away] → A rerun recognises it, and every message names the old tip and the command that puts it back.
- [A lower branch of a stack fails by itself while the top passes] → Its PR body says it was not tested alone, and the host's checks run on it.
- [The default branch moves again after the presentation] → Accepted. The user wants one check, and `update-pr` covers the open PR.
- [The author line matches two commits] → No copy is used, and the record gives no bullet.
- [Old and new copies of the commands are mixed] → The wiki says to reinstall `jois-git`, `jois-code` and the commit rule together.

## Migration Plan

The user reinstalls the two command folders and the commit rule with `Install-Toolkit.ps1` after the merge. Nothing is stored in a new format, so going back means installing the old version.
