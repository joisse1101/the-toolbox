---
name: "JOIS: Update PR"
description: Bring the open GitHub PR or GitLab merge request of the current branch up to date - restack after its base PR merged, push new commits, refresh the title and body. Start it only when the user asks or from /jois-code:run; never merges.
allowed-tools: Bash(git status:*), Bash(git branch:*), Bash(git log:*), Bash(git diff:*), Bash(git fetch:*), Bash(git ls-remote:*), Bash(git rev-parse:*), Bash(git merge-base:*), Bash(git cat-file:*), Bash(git rev-list:*), Bash(git rebase:*), Bash(git reflog show:*), Bash(git range-diff:*), Bash(git switch:*), Bash(git push:*), Bash(gh repo view:*), Bash(gh pr list:*), Bash(gh pr view:*), Bash(gh pr edit:*), Bash(git remote get-url:*), Bash(gh auth status:*), Bash(glab auth status:*), Bash(glab repo view:*), Bash(glab mr list:*), Bash(glab mr create:*), Bash(glab mr view:*), Bash(glab mr update:*), Skill, AskUserQuestion
hooks:
  PreToolUse:
    - matcher: Bash
      hooks:
        - type: command
          command: >-
            powershell -NoProfile -Command "if ([Console]::In.ReadToEnd() -match '(gh|glab)(\.exe)?[\x22\x5C\s]+(pr\s+(merge|.*--auto)|mr\s+(merge|accept|.*--(auto-merge|when-pipeline-succeeds))|api\b.*merge)') { [Console]::Error.WriteLine('update-pr never merges: the user runs gh pr merge or glab mr merge'); exit 2 }"
metadata:
  version: "1.16.2"
  last_updated: "2026-12-31"
---

# Update PR

Bring the open PR of this branch up to date.

- Up to three things can apply, in this order: a restack, a push, a refreshed title and body.
- Before them, a branch that is behind the default branch is rebased locally (Sync with the default branch).
- The PR body rules are in the sections at the end: PR body template and Author Verification.
- They are the same text as in `/jois-git:write-pr`.
  - Read "group" there as this one PR.
  - Read the "Create" call there as the "Update body" call of the Host section.

## Never

- Never merge.
  - This means no `gh pr merge`, no `glab mr merge` (or its alias `glab mr accept`), no `--auto`, `--auto-merge` or `--when-pipeline-succeeds`, no auto-merge and no merge through `gh api` or `glab api`.
  - A hook blocks all of these on both hosts.
  - The user merges.
- Never restack, push or edit the PR before the user types the confirmation word.
  - The one rebase before the word is the local one of the Sync with the default branch section, which pushes nothing.
- Never use `--force`.
  - `--force-with-lease=<branch>:<old-head>` is the only force form, and only for the push of a restack or of a rebased branch that the presentation showed and the user confirmed.
- Never rename the branch.
- Never delete the old base branch.
- Never run a command the user has not agreed to.
  - The git commands of the Sync with the default branch section need no agreement, and neither do the documented tests and install of Missing verification.
- Never edit code to make a run pass.
- Never put a PR body inline in a shell command. Pass it from a file (step 8).

## Unarchived work

Look for built work on this branch that is not archived, so the PR does not merge without what the archive stage writes. The steps say when to run this section. Read `<base>` here as the base whose commits the calling step listed.

### Finding it

For OpenSpec changes:

- Run `git diff --name-only origin/<base>...HEAD`.
- Take each `openspec/changes/<name>/` it lists that still exists and is not under `openspec/changes/archive/`.

For story slices:

- Find the slices of the branch as the Sources of a bullet section says, by a result file whose commit is on this branch. A commit's copy counts too, as that section says.
- A slice is unarchived when it has no `ARCHIVED.md`.
- A slice is also unarchived when the tested or reviewed commit that its `ARCHIVED.md` records differs from the one in its `validation.md` or `review.md`. Compare the recorded commits as written, never their copies.
- A `review.md` that says `Review: not run` is not compared.

Then read the `tasks.md` of each unarchived change and slice:

- When every task is ticked, the work is built and pending.
- When a task is unticked, or there is no `tasks.md`, show one warning line that names the work, such as `Not built, so not archived: openspec/changes/<name>`, and ask no question about it.

When nothing is pending, go on with no question.

### Asking

When work is pending, ask once with AskUserQuestion, naming all of it in that one question. Offer two answers:

- "Archive first (Recommended)"
- "Go on without archiving"

Never refuse the PR because of pending work. Never archive, and never skip archiving, without an answer: with no answer, push and create nothing and stop.

### Going on without archiving

Go on with the steps, and show one warning line in the presentation that names all the work left unarchived, such as `Left unarchived: <names>`.

### Archiving first

Start one archive stage for each pending work, one at a time, with the Skill tool in this session:

- For a slice, start `jois-code:archive` with the argument `slice <backlog>/<slice>`.
- For an OpenSpec change, start `openspec-archive-change`, or `opsx:archive` when only that is listed, with the argument `<name>`.

Never add the word `run` to an argument, so the stage asks its own questions and the user sees its diffs. A question a stage asks is the user's: pass it on and wait. A stage's summary, or the next command it names, ends that stage and not this command.

After each stage, run `git status --short`. It must list none of the paths the stage wrote, because an uncommitted file would be left out of the PR. When a stage refuses, fails, is not installed or leaves its files uncommitted, say which work and why, push and create nothing, and stop.

When every stage has succeeded and committed, start this command again from step 1, so the archive commit is among the commits it presents. When that new pass finds the same work still pending, say which, push and create nothing, and stop instead of asking again. When a stage ran on `main` or `master`, say that the commits already there stay on that local branch as well as on the new branch, and reset nothing.

Archiving is not the confirmation word: this command still waits for its confirmation word before any push.

## Sync with the default branch

Bring the branch up to date with the default branch before its PR is presented. Read `<default>` here as the default branch and `<branch>` as the current branch. The steps say when to run this section.

- Run it once per run, after the Unarchived work section, so an archive commit moves with the others.
- It rebases in the local repository only, with no question and no confirmation word.
- It pushes nothing.

### Checking

1. Run `git fetch`.
2. Run `git merge-base --is-ancestor origin/<default> HEAD`. When it succeeds, rebase nothing, say in the presentation that `<branch>` is up to date with `<default>`, and go on with the steps.
3. Otherwise `<default>` has moved. Go through the subsections below in order.

### Leaving the branch alone

When one of these holds, rebase nothing. Warn that `<default>` has moved and why the branch was left, show the warning in the presentation and go on with the steps.

- The current branch is `<default>`. Its commits go to new branches cut from `origin/<default>` anyway.
- `git rev-list --merges origin/<default>..HEAD` prints a commit, because a rebase would drop the merge.
- Another local branch contains the tip and has commits of its own.
  - List the branches with `git branch --contains HEAD --format="%(refname:short)"`.
  - Leave out `<branch>` and each branch whose `git rev-parse` equals `git rev-parse HEAD`.
  - Name each one that is left, and `/jois-git:write-pr stack`.
- An open PR has `<branch>` as its base. Name that PR.
  - GitHub: `gh pr list --base <branch> --state open --json number,headRefName`.
  - GitLab: `glab mr list --target-branch <branch> -F json`.
- In `/jois-git:write-pr` only: the branch is on the remote. `/jois-git:update-pr` skips this reason, because the branch of its PR is always there. Either of these shows it:
  - `git ls-remote --heads origin <branch>` prints a line.
  - `git branch -r --contains <oldest>` lists a branch. `<oldest>` is the first line of `git rev-list --reverse <old-base>..HEAD`, with `<old-base>` from Finding the old base. When there is no such line, only the first test counts.

### Uncommitted changes

Before a rebase, run `git status --porcelain --untracked-files=no`. When it prints a line, say that `<default>` has moved, name the files, present no PR and stop. Never stash, commit or discard them.

### Finding the old base

`<old-base>` is the commit below the branch's own commits. The commits of a lower branch that was squash-merged are not replayed.

1. List the user's merged requests with their last head commit, and keep those whose target was `<default>`.
   - GitHub: `gh pr list --author "@me" --state merged --limit 30 --json number,headRefName,baseRefName,headRefOid`.
   - GitLab: `glab mr list --author <user> --merged -F json`, fields `iid`, `source_branch`, `target_branch` and `sha`. Take `<user>` from `glab auth status`.
2. Run `git fetch origin <commit>` once for a last head commit that is missing locally (`git cat-file -e <commit>^{commit}` fails).
3. Take each of those commits for which `git merge-base --is-ancestor <commit> HEAD` succeeds and `git merge-base --is-ancestor <commit> origin/<default>` fails.
4. `<old-base>` is the one nearest the tip, with the highest `git rev-list --count origin/<default>..<commit>`.
5. With none, `<old-base>` is `git merge-base HEAD origin/<default>`.

### Rebasing

1. Note `<old tip>` with `git rev-parse HEAD`.
2. Run `git rebase --onto origin/<default> <old-base> <branch>`. When it refuses to start, report why and stop.
3. On a conflict:
   - Name the files that `git diff --name-only --diff-filter=U` lists.
   - Name the commit that `git log -1 --format="%h %s" REBASE_HEAD` prints.
   - Run `git rebase --abort`, so the branch is at `<old tip>` again.
   - Never resolve the conflict.
   - Present no PR, name no confirmation word and end.
4. Note `<new tip>` with `git rev-parse HEAD`, and `<count>`, the new commits on `<default>`, with `git rev-list --count <old tip>..origin/<default>`.
5. When `git rev-list --count origin/<default>..HEAD` prints 0, say that `<default>` already holds each change of the branch. Name `<old tip>` and how to put the branch back, present no PR and end.

### Reporting a rebase

The presentation says that `<branch>` was rebased onto `<default>`, which had `<count>` new commits, from `<old tip>` to `<new tip>`, and that nothing was pushed.

It also says how to put the branch back: `git switch --detach`, then `git branch -f <branch> <old tip>`, then `git switch <branch>`.

## Host

Read the host before any call to a hosting CLI. It picks `gh` (GitHub) or `glab` (GitLab) for the whole run.

### Reading the host

Run `git remote get-url origin` and take the host name from the URL. Three forms occur:

- `https://<host>/<path>`
- `ssh://git@<host>/<path>`
- `git@<host>:<path>`

If there is no `origin`, stop and say so. Change nothing.

### Classifying the host

Try these in order and use the first that fits:

1. `github.com` means GitHub. Use `gh` and never call `glab`.
2. A host name containing `gitlab` means GitLab. Use `glab` and never call `gh`.
3. Any other host: run `glab auth status --hostname <host>`. If it succeeds, the host is GitLab.
4. Otherwise stop and name the remote in the message. Push and create nothing. If `glab` could not be found (below), also say so.

### Finding glab

On Windows, when plain `glab` is not found, look for `C:\Program Files\glab\glab.exe`. If it exists, call it by that path for the rest of the run. Never add its folder to PATH, because that changes the user's machine. If it is absent too, stop, say `glab` is missing and name the folder you checked. Never install `glab`.

### Wording

On GitLab, call the item a "merge request" and number it `!<n>` in every reply and in the final summary. On GitHub, keep "PR" and `#<n>`. Ticket ids in commit messages are read the same way on both hosts. The rest of this file says "PR" and `#<n>`; read it with the GitLab words on a GitLab host.

### Calls

Use the column for the host. The steps name a call generically and point here.

| Call | GitHub | GitLab |
|---|---|---|
| Login check | `gh auth status` | `glab auth status --hostname <host>` |
| Default branch | `gh repo view --json defaultBranchRef -q .defaultBranchRef.name` | `glab repo view -F json`, field `default_branch` |
| Existing request | `gh pr list --head <branch> --state open` | `glab mr list --source-branch <branch>` (open is the default) |
| Create | `gh pr create --base <base> --head <branch> --title "<title>" --body-file <path>` | `glab mr create --target-branch <base> --source-branch <branch> --title "<title>" --description-file <path> --yes` |
| Change target | `gh pr edit <n> --base <base>` | `glab mr update <n> --target-branch <base>` |
| View | `gh pr view` | `glab mr view` |
| Update body | `gh pr edit <n> --body-file <path>` | `glab mr update <n> --description-file <path>` |
| Merge, branch kept | `gh pr merge <n> -s` | `glab mr merge <n> --squash` |
| Merge, branch deleted | `gh pr merge <n> -s -d` | `glab mr merge <n> --squash --remove-source-branch` |

The body always comes from a file. Never pass the description with `--description`.

The two merge rows are for the user to run. The command never runs them.

## Steps

1. **Check.**
   - Start with the Host section: read and classify the host, find `glab` if needed, then run the login check. Use that host's column of the Calls table for every call below.
   - Run `git branch --show-current`.
   - Get the default branch with the "Default branch" call.
   - On the default branch, stop.
     - There is no PR to update. Use `/jois-git:write-pr`.
   - Find the PR with the "Existing request" call for `<branch>`. Note its number, base branch and URL.
   - If there is none, list the closed requests of `<branch>` the same way (on GitLab add `--closed`), with number, base branch, merge state and URL.
     - A closed, unmerged PR whose base branch no longer exists on `origin` was closed by the host when its base branch was deleted.
     - The base is gone when `git ls-remote --heads origin <base>` prints nothing.
     - For such a PR, say it cannot be reopened and to use `/jois-git:write-pr`, then stop.
     - Otherwise say there is no open PR, to use `/jois-git:write-pr`, and stop.
   - Note uncommitted changes (`git status --short`). They are not in the PR.
2. **Read.**
   - Run `git fetch`.
   - Note `<old-head>` with `git rev-parse origin/<branch>`. It is the lease of any force-push, so never read it again.
   - Then run the "View" call for `<n>` and note its number, title, body, base branch and URL.
   - Run `git log --format="%h %s" HEAD..origin/<branch>`.
     - If it shows commits the local branch lacks, they can be the old commits of a rebase that an earlier run of this command made. Go on only when the PR's base branch is the default branch and both of these hold:
       - `git reflog show --format=%H <branch>` lists `<old-head>`, so the local branch once stood exactly there.
       - `git range-diff <remote-base>..<old-head> <local-base>..HEAD` shows no `<` pair, so every remote commit has a counterpart.
         - `<remote-base>` is `git merge-base origin/<default> <old-head>`.
         - `<local-base>` is `git merge-base origin/<default> HEAD`.
     - Otherwise say so, name the commits, and stop. The user reconciles them.
   - Commits to push: `git log --reverse --format="%h %s" origin/<branch>..HEAD`.
3. **Restack?**
   - It applies only when the PR's base branch is not the default branch. Below, that base branch is `<old-base-branch>`.
   - It applies when both of these hold:
     - The "Existing request" call for `<old-base-branch>`, listing merged requests (on GitLab add `--merged`), shows a merged PR into the default branch.
     - `git ls-remote --heads origin <old-base-branch>` still finds the branch.
   - A base that has an open PR, or no PR, is left alone.
   - When it applies, the new base is `origin/<default>`.
   - Otherwise the new base is `origin/` plus the PR's base branch.
   - When it applies, list the landings that the Old base section needs.
     - List the user's merged requests with their head branch, base branch, last head commit and merge commit.
       - GitHub: `gh pr list --author "@me" --state merged --limit 30 --json number,headRefName,baseRefName,headRefOid,mergeCommit`. The merge commit is `mergeCommit.oid`.
       - GitLab: `glab mr list --author <user> --merged -F json`, fields `iid`, `source_branch`, `target_branch`, `sha`, `squash_commit_sha` and `merge_commit_sha`. The merge commit is `squash_commit_sha`, or `merge_commit_sha` when that is empty. Take `<user>` from `glab auth status`.
     - Read the same fields for the merged PR of `<old-base-branch>`, which another user may have opened.
     - Count a merged request as a landing only when its base branch was `<default>` and no open request has the same head branch name.
   - The push expects the remote head `<old-head>` that step 2 noted.
   - Note `<head-before>` with `git rev-parse HEAD`, where a failed restack puts the branch back. It may hold commits that are not pushed yet.
   - Apply "Already restacked" of the Old base section to the landing of `<old-base-branch>`.
     - When the branch holds its merge commit, there is no rebase. Only the base changes, plus a plain push when commits are waiting.
   - Otherwise find `<old-base>` by the Old base section, for that same landing. It names a commit, never a branch.
   - When that section gives no certain answer, do as it says: offer no restack, change nothing, ask for the last commit of the merged PR and end the turn.
     - When the user names a commit, use it as `<old-base>` and go on with step 4.
   - This restacks only the current branch. `/jois-git:land` restacks a stack, one PR after each merge.
4. **Read the PR's commits.**
   - With a rebase to do:
     - Run `git log --reverse --format="%h %s" <old-base>..HEAD`.
     - Then run `git diff --numstat <old-base>..HEAD`.
     - These are the commits the restack keeps.
     - Read every `origin/<base>` in the later steps and sections, the Unarchived work section included, as `<old-base>`.
   - Otherwise:
     - Run `git log --reverse --format="%h %s" origin/<new-base>..HEAD`.
     - Then run `git diff --numstat origin/<new-base>...HEAD`.
   - If there are no commits, say so and stop.
   - Scan the added lines.
     - Block, naming the file, on a secret or credential, an `.env*` file, a `*.pem` or `*.key` file, or build output.
     - Warn on `console.log`, `print` or `debugger` calls and commented-out code.
   - Then run the Unarchived work section, before step 5.
   - Right after it, run the Sync with the default branch section.
     - It does not apply when step 3's restack applies, or when the PR's base branch is not the default branch.
     - After a rebase, run the `git log` and `git diff --numstat` of this step again, because the commit ids and the size changed.
   - With no restack, the branch is rebased when `git merge-base --is-ancestor <old-head> HEAD` fails, by this run or by an earlier one. Its push is then a force-push.
     - Run `git range-diff <remote-base>..<old-head> <local-base>..HEAD`, with both bases found as in step 2, for the presentation.
5. **Classify, then gather verification.**
   - Decide whether the PR needs no tests, as Needs no tests below says.
   - If it does, skip this step: no test run and no question.
   - Otherwise gather verification as Author Verification says.
     - The order is the slice's `validation.md` and `review.md`, an OpenSpec change's `tasks.md`, runs seen in this conversation, then the documented tests, which run without asking.
     - After a rebase in step 4, the documented tests run whatever the other sources record.
     - When the rebase is from an earlier run and step 4 rebased nothing, only a run in this conversation since that rebase counts. With none, the documented tests run as Missing verification says, and a recorded result says that it ran before the rebase.
     - A failed run ends the turn here, as Missing verification says.
   - If a question is needed, ask it once, in plain text, and end the turn.
   - Continue from the reply.
6. **Compose** the new body from the PR body template, as the sections below say, from the commits in step 4.
   - A PR that needs no tests gets a one-sentence Summary and no testing block.
   - The title stays as it is, unless one of these holds:
     - The user asked for a new one.
     - It no longer fits the commits: a one-commit PR whose commit subject changed, or commits of another type added.
   - A new title is `type(scope): subject`, lowercase, imperative, with no period.
     - The squash merge makes it the commit on the base.
   - Related Issues come from three places: `#n` or ticket ids in commit messages or the branch name, and the `issues` of the slices on the branch. Otherwise omit the section.
     - Slices: find them as Sources of a bullet says (a reduced slice holding only `ARCHIVED.md` and `source.json` counts). Read each one's `source.json` and take the full issue URLs in the `issues` of its stories. Read files only; make no tracker call for this.
     - An issue URL on this repository (same host and path as `origin`) gets `Closes #<n>` only when every story whose Notes hold the exact line `Source issue: <url>` is built. Otherwise it gets `Refs #<n>`. GitHub and GitLab use the same keywords.
     - Find those stories by plain-text search of `user-stories.csv` and `user-stories/proposals.csv` in every backlog under `.plans`. Make no tracker call.
     - A story is built when its Title is in the `source.json` of a slice on the branch or of an archived slice (a slice folder holding `ARCHIVED.md`, in `slices/<slice>/` or in `slices/archived/<slice>/`).
     - An issue URL on another repository gets `Refs <url>`, never `Closes`.
     - A commit message's own `Closes #<n>` stays in the body. When the slice rule would give `Refs #<n>` for it, warn in the presentation.
     - For every `Refs` that comes from the slice rule, and for every such warning, the presentation names the stories of that issue that are not built yet, by Title. The body does not name them.
   - Never invent a related issue.
7. **Compare.**
   - Write the new body to a file outside the repository with the file-writing tool.
     - Use the session's scratch directory if it names one, otherwise the OS temp directory.
   - Save the live body, from the "View" call for `<n>`, to `<scratch>/live-body.md`.
     - Use the file-writing tool with the body from step 2.
   - Then run `git diff --no-index <scratch>/live-body.md <scratch>/new-body.md`.
   - Name any text the live body has that the template does not produce.
   - The new body drops that text unless the user says to keep it.
8. **Present and stop.**
   - Show, in this order, what will happen after the word:
     - The restack, if any: `git rebase --onto origin/<default> <old-base> <branch>`, then the "Change target" call to `<default>` (`gh pr edit <n> --base <default>`, or on GitLab `glab mr update <n> --target-branch <default>`), then `git push --force-with-lease=<branch>:<old-head> origin <branch>`.
     - With that restack, the old base commit `<old-base>` with its subject, and how it was found: the shared commit, the same author line, or named by the user.
     - With that restack, that a failed base change or push puts the base and the branch back.
     - A base change alone, when the branch is already restacked: the "Change target" call to `<default>`.
     - With either, a note that `/jois-git:land` restacks a stack, one PR after each merge, so the PRs above this one wait for their turn.
     - With no restack, the force-push of a rebased branch: `git push --force-with-lease=<branch>:<old-head> origin <branch>`, with the `git range-diff` output of step 4 that compares the old and new commits.
     - With no restack and no rebased branch, the push, if any: the commits a plain `git push` sends.
     - Whether the PR needs tests and why, in one line, so the author can reply that it does.
     - The title (old and new, or "unchanged") and the body diff.
     - The size.
     - Any dropped text.
     - Any warning, block, or run reported as failed, timed out or out of date.
     - The warning lines of the Unarchived work section.
     - The result of the Sync with the default branch section, when it ran: the up to date line, its warning, or the count of new commits, the old tip, the new tip and how to put the branch back.
   - Tag each verification bullet and reviewer step with its source (Author Verification, Sources).
   - Name a common confirmation word that differs from your previous prompt's.
   - Say: "Reply with <word> to do this, or tell me what to change."
   - Then end the turn and call no tool.
   - "Yes" or "looks good" is not the word.
   - After any change request, present again with a new word.
   - A rebased branch is something to push.
   - If there is nothing to restack, push or change, say the PR is up to date, give the warning lines of the Unarchived work section and stop.
9. **Apply** after the word, in this order, stopping at the first failure.
   - Restack:
     - Run `git rebase --onto origin/<default> <old-base> <branch>`.
     - When it refuses to start, for example because of uncommitted changes, report why and stop before the base change. Nothing has changed.
     - On a conflict, run `git rebase --abort`, leave the branch as it was, report the conflict and stop.
     - Then run the "Change target" call to `<default>`. When it fails, do not push: put the branch back, report the failure and stop.
     - Then run `git push --force-with-lease=<branch>:<old-head> origin <branch>`. This push sends the new commits too.
     - When the push fails, run "Change target" back to `<old-base-branch>`, put the branch back, report the failure and stop. When the call back fails too, report that as well.
     - The base changes first because a push while the PR still conflicts with its old base can start no CI run.
     - To put the branch back, run `git switch --detach`, then `git branch -f <branch> <head-before>`, then `git switch <branch>`.
   - Base change alone, when the branch is already restacked:
     - Run the "Change target" call to `<default>`. When it fails, report it and stop.
   - Rebased branch, with no restack:
     - Run `git push --force-with-lease=<branch>:<old-head> origin <branch>`, with the `<old-head>` that step 2 noted.
     - Run no `git fetch` before it.
     - If it is refused, someone pushed in the meantime. Report it, force nothing, do not edit the PR and stop.
   - No restack, no rebased branch and commits to push:
     - Run a plain `git push`.
     - If it is rejected, report it and stop. Never force.
   - Body:
     - Write the new body, without the source tags, to the file from step 7 with the file-writing tool.
     - Never write it from a shell command and never put it inline in one.
     - The hook refuses any shell command whose text contains the merge words, and a body may contain them.
     - Run the "Update body" call for `<n>` with that file.
     - Add `--title "<title>"` only when the title changes.
   - Then run the "View" call for `<n>` to confirm the title, base branch and URL.
10. **Summarize.**
    - Give the PR number, URL and base.
    - Say what ran (restack, push, body, title) and what did not and why.
    - You stay on the branch.
    - For a rebased branch, name `<old-head>`, the tip the remote held before the force-push, or still holds when the push did not happen. `git switch --detach`, then `git branch -f <branch> <old-head>`, then `git switch <branch>` puts the local branch back to it.
    - Give the merge command for the user to run, and run none.
      - Use "Merge, branch deleted" (`gh pr merge <n> -s -d`, or on GitLab `glab mr merge <n> --squash --remove-source-branch`).
      - Use "Merge, branch kept" (`gh pr merge <n> -s`, or on GitLab `glab mr merge <n> --squash`) without the branch-deleting option when another PR is based on this branch, because deleting its branch closes that PR.
    - After a restack, remind the user that the old base branch is still on `origin`.
      - `git push origin --delete <old-base-branch>` removes it.
    - On GitLab, add this warning:
      - A project can delete the source branch when a merge request merges, by default.
      - Say to untick "Delete source branch" on a merge request that another one is based on, and on any branch the user will reuse.

## Old base

The old base is the last commit of the request's branch that belongs to a merged request. A restack moves only the commits above it.

### Terms

- A landing is a request merged into `<default>`.
- Its `<last-head>` is its last head commit on the host.
- Its `<merge-commit>` is its merge or squash commit on the host.
- Both commits of each landing must exist locally.
  - Check each with `git cat-file -e <sha>^{commit}`.
  - When one is missing, run `git fetch origin <sha>` once.
  - When it is still missing, there is no certain answer (below).

### Already restacked

- When `git merge-base --is-ancestor <merge-commit> <branch>` succeeds, the branch already holds that landing.
- Leave such a landing out of the rules below.
- When it is the landing of the request's base branch, do no rebase and no push.
  - Only change the base, when the base is still the merged branch.

### Finding it

For a landing, apply both rules and take the result nearest the tip.

- One rule alone is not enough, because a base that was amended but never restacked still shares a lower request's commit, below its own old one.

The two rules:

- **Shared commit.**
   - Run `git merge-base <last-head> <branch>`.
   - Use the result unless `git merge-base --is-ancestor <result> origin/<default>` succeeds.
- **Same author line.**
   - Run `git log --format="%H|%ae|%at|%s" origin/<default>..<branch>`.
   - Run `git log --format="%H|%ae|%at|%s" origin/<default>..<last-head>`.
   - The result is the commit of the branch nearest the tip whose email, author date and subject all equal those of a commit of the landing.
   - A rebase keeps all three.

Which landings to use:

- When the request's base is the merged branch, use that branch's landing.
- When the request's base is `<default>`, because the host changed it, apply the rules to every landing that is not left out and take the result nearest the tip.

### Tracing the commits below it

- Run `git rev-list origin/<default>..<old-base>`.
- Every commit listed must pass one of these:
  - `git merge-base --is-ancestor <commit> <last-head>` succeeds for some landing.
  - Its email, author date and subject equal those of a commit of some landing, as in the Same author line rule.
- A commit that passes neither is untraced, so stop and name it.

### No certain answer

- There is none when the rules find no old base, a commit is untraced, or a landing's commit cannot be fetched.
- Change nothing for that request.
- Show `git log --oneline origin/<default>..<branch>`.
- Ask for the last commit that belongs to the merged request.
- A restack from a commit the user names always needs the confirmation word, even when range-diff shows it unchanged.

## PR body template

Fill every section below, then delete the `<!-- -->` comments before opening the PR.

- Keep the emoji headings exactly as written.

```markdown
## 📌 Summary
<!-- What this PR does and why it is needed. Lead with the why; the diff already shows the what.
     One sentence when the group needs no tests. -->

## 🔗 Related Issues / Tickets
<!-- OMIT THIS WHOLE SECTION unless a commit message, the branch name or the `issues` in a slice's
     `source.json` references an issue or ticket (Closes #123, Refs #123, Fixes PROJ-456). Never invent one. -->

## 🛠 Type of Change
- [ ] 🐛 Bug fix (non-breaking change fixing an issue)
- [ ] ✨ New feature (non-breaking change adding functionality)
- [ ] 💥 Breaking change (fix or feature causing existing functionality to fail)
- [ ] ♻️ Refactoring / Technical Debt (no logical/functional changes)
- [ ] 📚 Documentation / Comments
- [ ] 🧪 Tests (adding missing or updated tests)

## 📝 Changes Made
<!-- One bullet per commit in this PR: the commit subject, copied from `git log`. -->
-

### Scope
<!-- One block per slice of this branch that has `UC-<slice>.md` or `ARCHIVED.md`. See Ticking rules.
     OMIT this subsection when the branch has no such slice. -->
**In scope:**
- Story Title: AC-<slice>-<name>, AC-<slice>-<name>

**Out of scope:**
- An open question or rule that no task's `Verify:` line names

### Decisions made without review
<!-- One bullet per decision entry of the slices, from `decisions.md` or `ARCHIVED.md`. OMIT this subsection
     when no slice of the branch has an entry. -->
- **<stage>:** <choice>, because <reason>

## 🧪 How Has This Been Tested?
<!-- List the tests this PR adds or changes under the first box.
     OMIT this heading and the two subsections below when the group needs no tests. -->
- [ ] Automated Unit / Integration Tests passed
- [ ] Manual testing completed

### Author Verification
<!-- What the author ran and saw, one bullet per check. Never state a result no source records. -->
- **Label:** command or input, then the observed result

### How to Test This PR
<!-- Steps for a reviewer, numbered, each command in a fenced block. See Author Verification. -->
1. Fetch and check out this branch.
```

### Ticking rules

- **Type of Change:**
  - `feat` ticks New feature.
  - `fix` ticks Bug fix.
  - `refactor`, `perf` and `style` tick Refactoring.
  - `docs` ticks Documentation.
  - `test` ticks Tests.
  - A `chore`, `build`, `ci` or `revert` group touching only docs or specs ticks Documentation, otherwise nothing.
  - Tick Breaking change when any commit subject has `!` after the type or any commit body has a `BREAKING CHANGE` footer.
  - Several boxes may be ticked.
- **Scope:**
  - Find the slices of the branch as Sources of a bullet says. Read files only.
  - For a slice whose folder holds `UC-<slice>.md`, list under "In scope" each story of its `**Stories**` block by Title, with the `AC id` of each row of its Acceptance criteria table whose `Story` is that Title.
  - Under "Out of scope" list each row of `## Open questions`, and each row of `## Non-functional and security rules` that no `Verify:` line of the slice's `tasks.md` names, by its text. Say "None" when there are none.
  - For a reduced slice (a folder holding `ARCHIVED.md` and no `UC-<slice>.md`), copy the **In scope** and **Out of scope** lists of the `## Scope` section of `ARCHIVED.md`, and say "None" when its out-of-scope list is `None`.
  - When `ARCHIVED.md` of a reduced slice holds no `## Scope` section, list only the story Titles that `ARCHIVED.md` records, or `source.json` when `ARCHIVED.md` has none, and write no out-of-scope list.
  - A slice with a `UC-<slice>.md` but no `tasks.md` has no `Verify:` lines, so every rule is out of scope; say so.
  - With several slices, give each its own block headed by the slice name.
- **Decisions made without review:**
  - Read `decisions.md` in the folder of each slice of the branch. `/jois-code:archive` removes this local file when it runs, so for a folder that holds `ARCHIVED.md` and no `decisions.md`, read the bullets under the `## Decisions made without review` heading of `ARCHIVED.md` instead.
  - Each entry is a bullet `<stage>: <question> | <options> | <choice> | <reason>`. Write one bullet per entry with the stage, the question, the choice and the reason, in file order.
  - Omit the subsection when no slice has an entry in either place. Never invent an entry.
- **Needs no tests:**
  - Omit the testing block (How Has This Been Tested?, Author Verification and How to Test This PR).
  - Write Summary as one sentence that leads with why.
  - Related Issues, Type of Change and Changes Made follow the rules above.
  - Needs no tests below says when this applies.
- **Automated:**
  - Tick when the group adds or changes a test file.
  - List those files and the test names under the box.
  - The user has said to assume the tests were run.
  - Leave it unticked when a test run of this command for the group did not pass.
- **Author Verification:**
  - Bullets come from the slice's `validation.md` and `review.md`, the matching OpenSpec `tasks.md`, runs seen in this conversation and, where none has any, the user's answer.
  - The Author Verification section says how.
  - A bullet reports no result its source lacks.
  - Quote a count only when a source records it.
  - With no bullets, write `- None recorded.`
- **Manual:**
  - Tick only when at least one Author Verification bullet is a manual check.
  - A manual check is a command run or behavior observed by hand, not the repository's test command.
  - Otherwise leave it unticked.
- **How to Test This PR:**
  - Steps follow the Author Verification section.
  - Delete the subsection if none survive.
- No visual-proof section. Do not add one.

## Author Verification

How to fill the two testing subsections of the template.

- Sources are read, not guessed.
- The only commands run for it are the documented tests and their install (Missing verification).

### Needs no tests

A group needs no tests when both of these hold:

- Its commit type is `chore`, `build`, `ci`, `docs` or `revert`.
  - For a group of several commits, every commit's type.
- Its diff changes no behavior.

Judge from the diff, never from a list of paths.

- Behavior is executable code, tests and migrations.
- Behavior is also files that instruct an agent or tool: prompts, skills, commands, hooks and workflows, even when they are Markdown, JSON or YAML.
- Prose documentation, specs, comments, manifests, lockfiles and formatting are not behavior.
- An extension is only a hint. Read the change.
- When unsure, the group needs tests.

Such a group has none of these:

- Verification gathered.
- A test run.
- A question.
- Any of the three testing headings in its body.

The presentation says which groups need no tests and why.

- The author can reply that one does.
- The next presentation then treats it as needing tests.

### Sources of a bullet

Read the result files of the slices this branch built first. A slice is the folder `<backlog>/slices/<slice>/` that `jois-story-plan` writes into the planner's data folder, or `<backlog>/slices/archived/<slice>/` once archive has moved it. `/jois-code:apply` writes `review.md` into it, and `/jois-code:validate` writes `validation.md` (or `validation.partial.md` for one story). The data folder is not tracked by git, so these files are read from the working tree and never staged.

Find the slices of the branch:

- Glob `**/slices/**/validation.md`, `**/slices/**/validation.partial.md` and `**/slices/**/review.md` from the project root. `**` also matches no folder, so each pattern finds a slice in `slices/<slice>/` and in `slices/archived/<slice>/`. The slice name is the folder that directly holds the file, never `archived`.
- Also glob `**/slices/**/ARCHIVED.md` for a slice whose folder holds none of those three files.
- Read the header of each file: `Tested commit:` in a validation file, `Reviewed commit:` in `review.md`.
- Keep a file when its commit is on this branch: `git merge-base --is-ancestor <commit> HEAD` succeeds and `git merge-base --is-ancestor <commit> origin/<base>` fails.
  - When the first command fails, look for the commit's copy, as A rewritten commit says below.
- If two folders name the same slice (for example a copy under `.trees/`, or folders in both places), keep only the one whose commit is on this branch. If both are, list them and ask which one in the step 5 question.
- The slice's bullets go to the group that holds that commit, or its copy.

#### A rewritten commit

When `git merge-base --is-ancestor <commit> HEAD` fails for a `Tested commit` or a `Reviewed commit`, a rebase may have rewritten it. Look for its copy:

1. Read the commit's author line with `git log -1 --format="%ae|%at|%s" <commit>`. When the commit is not in the local repository, there is no copy.
2. Run `git log --format="%H|%ae|%at|%s" origin/<base>..HEAD`. Exactly one line must have the same author email, author date and subject. Its commit is `<copy>`. With none or several, there is no copy.
3. Let `<n>` be the number that `git rev-list --count origin/<base>..<copy>` prints. Run `git range-diff <commit>~<n>..<commit> <copy>~<n>..<copy>`.
4. The copy counts only when the output has `<n>` pairs and every one is `=`.

Read the result this way:

- A copy takes the place of the recorded commit in both checks: on this branch, and current.
- A bullet from a file read through a copy names the recorded commit and says that the validation ran before the rebase. For `review.md`, it says that the review ran before the rebase.
- When step 4 refuses the copy, tell the user that the record is out of date because the rebase changed the lines around it, or the commit was amended. Name the commit and write no bullet from the file.
- With no copy, the commit is not on this branch.

A file is current when its commit equals `git rev-parse HEAD`, or when `git diff --name-only <commit> HEAD` lists only paths under `wiki/` or the slice's own `ARCHIVED.md`, `source.json` and `tasks.md`, deletions of the slice's own working files and `designs/` copies, as `git diff --name-only --diff-filter=D <commit> HEAD` lists them, or the root `CLAUDE.md` (a `CLAUDE.md` in a subfolder is a change), because none of these changes the code; the slice's own files are those in `slices/<slice>/` and in `slices/archived/<slice>/`, and a file that only moved between the two counts too, such as the user's own `notes.md`. An edit to a `designs/` copy or to a working file other than `tasks.md` is a change. Otherwise tell the user the file is out of date, name the first path outside them that changed since, and write no bullet from it.

Sort each current file by its header:

| File | Bullet |
|---|---|
| `validation.md` with `Validated: yes` | `/jois-code:validate slice <backlog>/<slice>`: every claim met, with the claim count and the tested commit. Source `validation.md`. |
| `validation.md` with `Validated: no` | The counts of `met`, `not met` and `could not test` claims, then one sub-bullet per claim that is not `met`, with its claim ID, source and reason. Tell the user the slice is not validated. Source `validation.md`. |
| `validation.partial.md` | Only when no current `validation.md` exists: the story it tested and its counts, marked as a partial run of one story. Source `validation.partial.md`. |
| `review.md` with `Review: run` | `/jois-code:review` at the reviewed commit, with the fix rounds and whether the static and behavioural checks ran, then one sub-bullet per line under `## Known, not fixed`. Source `review.md`. |
| `review.md` with `Review: not run` | The review was not run, with the reason the file gives. Source `review.md`. |
| `ARCHIVED.md` | Only for a slice whose folder holds no current `validation.md` and no current `review.md`: the validation bullet from its `## Validation` table (tested commit, run, claim counts) and the review bullet from its `## Review` table (status, reviewed commit, fix rounds, checks), then one sub-bullet per line under `### Known, not fixed` and `### Not fixed by design`. Source `ARCHIVED.md`. |

A validation bullet is manual, because validate tests the running code with agents and a browser, not only the repository's test command. Quote only the counts and reasons the file records, and never call a slice validated that the file does not.

`ARCHIVED.md` is what `/jois-code:archive` writes in a slice folder. Archive removes the result files when it runs, and `ARCHIVED.md` then holds the archive's copy of them. Its summary is that copy, so it comes after a current `validation.md` or `review.md`: when the folder still holds a current one, read that file as above and take from `ARCHIVED.md` only what the folder lacks. Read its `Tested commit` and `Reviewed commit` rows as the commit headers above, and apply the same branch and currency checks. A `Review` row of `not run` gives the not-run bullet.

A known line in `ARCHIVED.md` is either the text itself or one link to a wiki page, written `See [<heading>](<path>#<anchor>)`, such as `See [Known limits](<path>#known-limits)`. For a link, open that file, read the lines under the linked heading and write one sub-bullet per line, still with source `ARCHIVED.md`. If the file or heading is missing, write the link as the sub-bullet and say the lines could not be read.

A group whose commits touch an OpenSpec change also reads that change's `tasks.md`.

- The change is in `openspec/changes/<name>/` or `openspec/changes/archive/*-<name>/`.
- Sort each task by its text:

| Task | Bullet |
|---|---|
| Checked, asks to verify, dry-run or run something, and records the outcome (a `(result: ...)` clause or the outcome in the text) | The check and the recorded result. Source `tasks.md N.N, result recorded`. |
| Checked, asks to verify, but records no outcome | The check only, no outcome. Source `tasks.md N.N, no result recorded`. |
| Unchecked, or plain work with nothing to verify | None. |

Then read this conversation for **runs**.

- A run is a test, build, type-check or lint command with its output visible, run by Claude or by the user (`!`).
- Each run yields a bullet with source `chat`, under these rules:
  - A run covers a group only if its directory or paths include a directory the group's diff changes.
  - A run at the repository root covers every group.
  - State only the outcome and counts the output shows.
  - Infer nothing from the command alone.
  - The latest run of a command is the one that counts.
  - If the branch was rebased after the run, tell the user the run is out of date and write no bullet for it.
  - If it failed, tell the user it failed and write no passing bullet.
  - If an Edit or Write in the conversation touched a file in the group's diff after the run, tell the user the run is out of date and write no bullet for it.
  - A summarized history, or a session with no runs, contributes nothing.
  - Never reconstruct a run you cannot see.
  - A `chat` bullet and a slice or `tasks.md` bullet can both appear, because they record different runs.

Rules for every bullet:

- Never add a result a source lacks.
- Quote a count (tests passed, files copied) only when the source gives it.
- A bullet is **manual** when it is a command run or behavior seen by hand.
- Running the repository's test command is automated.

### Missing verification

A group has none when no source above gives a bullet with a result.

- That means no current `validation.md` or `review.md` of a slice on this branch, no OpenSpec task with a recorded result, and no usable run.
- A group that needs no tests is never one of them, and gets no test run.

The documented tests run for a group that has none, without asking. After a rebase by the Sync with the default branch section they run for every group that needs tests, whatever any source recorded.

- An earlier run in the conversation is then out of date. Tell the user, and write no bullet from it.
- A bullet from a `tasks.md` result or a slice's result file that was recorded before the rebase says that it ran before the rebase.

#### Picking the commands

- Pick, for each directory the group's diff changes, the test command a repository document states.
  - The documents are `CLAUDE.md`, the README, `package.json` scripts and a testing page.
- Copy it as written with no added flags.
- Every script and path in it must exist in the checkout. Drop it if one does not.
- Do not invent a command. Run nothing for a directory with no documented command.

#### Installing dependencies

Install before the tests when either of these holds:

- The branch was rebased and `git diff --name-only <old tip>...origin/<default>` lists a lock file or requirements file of a tested directory.
- The dependencies of a tested directory are missing.

Use the project's documented install, inside the project folder only. Never install anything global.

#### Running the commands

- Run them before any PR is presented, each through the normal permission prompt.
- They run on the checked-out branch tip, including uncommitted changes. Say so in the presentation.
- Give each the longest timeout the shell tool allows.
- A command that can outlast that timeout, or that the shell moved to the background, is waited for until it ends.
  - Start a command that can outlast it in the background.
  - Wait for its end notice. Do not poll it, and start no second copy.
  - Then read its full output and its exit code.
- Until every run has ended, present no PR, name no confirmation word, and switch, rebase and push nothing.
- Start commands for different directories side by side only when neither writes files the other reads.

#### Reading the results

- A passing run becomes a `chat` bullet with the command and the counts its output shows.
- A run counts as timed out only when it was cut off before it ended.
- A timed-out or unreadable run does not block the PR.
  - Tell the user, show it as a warning and write no passing bullet.
- A failed run or install stops the command before the confirmation word.
  - Show the failing output.
  - Present no PR, name no confirmation word and end the turn.
  - Change no code.
  - When the branch was rebased, name `<old tip>` and how to put the branch back: `git switch --detach`, then `git branch -f <branch> <old tip>`, then `git switch <branch>`.
- Go on after a failure only when the user says so.
  - Do not run the failed command again, unless the user asks for it.
  - Present the PR with the failure as a warning and no passing bullet for that command.

#### Asking what the user ran

After the runs, ask once, in plain text, then end the turn. Ask what the user ran and saw for all of these together:

- Every group that needs tests and still has no bullet with a result. After a rebase, a result from before it does not count.
- Every changed directory that needs tests, has no documented command and is covered by no source.

Turn the answer into bullets with source `user`, and add nothing the reply did not say. If the user ran nothing, write `- None recorded.` and leave Manual unticked.

### How to Test This PR

Suggest steps from these sources:

- The group's diff.
- Its commit bodies.
- The evidence column of its slice's `validation.md`, which names the command or page each claim was tested with.
- When the slice folder holds no `validation.md`, the `### Commands and pages` list under `## Validation` in its `ARCHIVED.md`.
- The `tasks.md` of its OpenSpec change.
- The commands run in this conversation.
- The repository's own documents.

Aim the steps at what the group changes.

- For a fix, show how to confirm the fix, naming the test the group adds and the behavior it confirms.
- For a feature, show how to exercise it.
- The repository's general test command may follow.
  - It is not the only step when the group's own tests or checks can be named.

Keep a step only if it is one of these:

1. **Checkout**: `git fetch`, then `git switch <branch>`. Always first.
2. **Run**: a command a document states, or a command this conversation shows was run (source `chat`).
   - It is for a directory the diff changed, copied as written with no added flags.
   - A conversation command follows the run rules above.
     - It covers the diff's directory.
     - A later edit to the group's files makes it out of date.
     - A failed run is not a step.
   - Check that every script and path in it exists in the checkout.
   - Drop the step if one does not. Do not repair it.
3. **Read**: a file in the diff and why to start there.
   - A script no document explains and the conversation never ran gets a read step at most, never a run step.

Further rules:

- Never invent a command or flag that neither a document nor the conversation shows.
- A summarized history contributes no step.
- Put each command in a fenced block.
- Delete the subsection if only the checkout step is left and the diff has nothing worth reading first.
- A group that needs no tests has no steps.

### Sources

When presenting a PR, tag every bullet and step with one of these:

- `validation.md`
- `validation.partial.md`
- `review.md`
- `ARCHIVED.md`
- `tasks.md N.N, result recorded`
- `tasks.md N.N, no result recorded`
- `chat`
- `UC-<slice>.md` (a Scope bullet)
- `decisions.md`
- `repo docs`
- `inferred from diff` (a read step, or a run step chosen among documented commands)
- `user`

The author reviews the draft and the tags show where to look first.

- Strip every tag from the body passed to the "Create" or "Update body" call of the Host section.
