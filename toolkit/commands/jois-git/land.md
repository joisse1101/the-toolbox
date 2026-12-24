---
name: "JOIS: Land"
description: Bring a stack of squash-merged PRs up to date after a merge - restack every PR above the merged one, check each restack with range-diff, tidy local branches. Manual only; never merges.
disable-model-invocation: true
allowed-tools: Bash(git status:*), Bash(git fetch:*), Bash(git rebase:*), Bash(git range-diff:*), Bash(git rev-parse:*), Bash(git rev-list:*), Bash(git log:*), Bash(git merge-base:*), Bash(git ls-remote:*), Bash(git push:*), Bash(git merge:*), Bash(git branch:*), Bash(git switch:*), Bash(git cat-file:*), Bash(git remote get-url:*), Bash(gh repo view:*), Bash(gh pr list:*), Bash(gh pr view:*), Bash(gh pr edit:*), Bash(gh auth status:*), Bash(glab auth status:*), Bash(glab repo view:*), Bash(glab mr list:*), Bash(glab mr view:*), Bash(glab mr update:*)
hooks:
  PreToolUse:
    - matcher: Bash
      hooks:
        - type: command
          command: >-
            powershell -NoProfile -Command "if ([Console]::In.ReadToEnd() -match '(gh|glab)(\.exe)?[\x22\\\s]+(pr\s+(merge|.*--auto)|mr\s+(merge|accept|.*--(auto-merge|when-pipeline-succeeds))|api\b.*merge)|git(\.exe)?\s+push\b.*(--force(?!-with-lease=)|\s-[a-zA-Z]*[fd]|--delete|\s[+:]\S)') { [Console]::Error.WriteLine('land never merges (the user runs gh pr merge or glab mr merge) and never pushes with --force without a lease, with --delete, with -f or -d, or with a refspec that starts with + or a colon'); exit 2 }"
metadata:
  version: "1.2.0"
  last_updated: "2026-12-23"
---

# Land

Bring a stack of squash-merged PRs up to date after a merge.

- A restack moves each PR above a merged one onto the default branch.
- A range-diff check decides whether a restack needs the user's confirmation word.
- A tidy-up then moves local `<default>` and deletes merged local branches.
- A run with nothing merged only reads, so `/loop <interval> /jois-git:land` can run it on a timer.

## Never

- Never merge.
  - This means no `gh pr merge`, no `glab mr merge` (or its alias `glab mr accept`), no `--auto`, `--auto-merge` or `--when-pipeline-succeeds`, no auto-merge and no merge through `gh api` or `glab api`.
  - A hook blocks all of these on both hosts.
  - The user merges.
- Never use `--force`.
  - `--force-with-lease=<branch>:<old-head>` is the only force form, and only after the range-diff check (step 5) or the user's word.
- Never delete a remote branch.
  - This means no `git push --delete` and no `git push origin :<branch>`.
  - Deleting a base branch closes the requests based on it on GitLab, and the host's "delete source branch" option is the user's choice.
- Never push before the check.
  - A branch is pushed only when every pair of its range-diff is unchanged, or after the user types the confirmation word.
- Never leave a rebase half done: on a conflict run `git rebase --abort`.
- Never run a command the user has not agreed to, beyond the pushes this file defines.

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
   - Get the default branch with the "Default branch" call. Below it is `<default>`.
   - Run `git fetch`.
   - Run `git status --short`.
     - On any output, change nothing and tell the user to commit or stash first, then stop.
   - Note the current branch (`git branch --show-current`). Later steps call it the branch noted in step 1.
2. **List the stacks.**
   - List the user's open requests with their number, head branch, base branch and head commit.
     - GitHub: `gh pr list --author "@me" --state open --json number,headRefName,baseRefName,headRefOid`.
     - GitLab: `glab mr list --author <user> -F json`, fields `iid`, `source_branch`, `target_branch` and `sha`. Take `<user>` from `glab auth status`.
   - List the user's merged requests the same way, with their head branch, base branch and last head commit.
     - GitHub: `gh pr list --author "@me" --state merged --limit 30 --json number,headRefName,baseRefName,headRefOid`.
     - GitLab: `glab mr list --author <user> --merged -F json`, fields `iid`, `source_branch`, `target_branch` and `sha`.
   - Count a merged request as a landing only when both hold:
     - Its base branch was `<default>`. A request merged into another feature branch is not a landing.
     - No open request has the same head branch name. That name was reused for new work.
   - Build each chain of bases: a request whose base branch is the head branch of another open request sits above it.
   - A request is marked for restack when either holds:
     - Its base branch is the head branch of a landing, so its base PR has merged on the host.
     - Its branch contains the last head commit of a landing (`git merge-base --is-ancestor <last-head-commit> <branch>`, run only when that commit exists locally). This covers a base that GitHub already retargeted to `<default>` when it deleted the merged branch, and a request above a restack that has not finished.
   - `<old-base>` of a marked request is the last head commit of the landing that marked it.
   - A request above a marked one is part of the same restack.
   - Merged means merged on the host. A squash merge makes new commits, so `git merge-base --is-ancestor` says nothing about it, and only the last head commit of the landing is tested that way.
   - When no request is marked, say that nothing merged, that nothing changes and that no push was made. Then skip to step 7. The tidy-up of step 8 acts only when there is something to tidy, so the run costs reads only.
3. **Plan.**
   - Order each marked chain from the lowest request to the highest.
   - For each request note `<old-head>`, which is `git rev-parse origin/<branch>`.
   - Stop for that request, and for every request above it, when the local `<branch>` tip is not `<old-head>`. Say it has unpublished or missing commits.
   - `<old-base>` is the last head commit of the landing that marked the request (step 2), not `origin/<base>`.
     - It must exist locally: `git cat-file -e <old-base>^{commit}`.
     - When it is missing, run `git fetch origin <old-base>` once. When it is still missing, stop for that chain and say the commit could not be fetched.
4. **Restack, base to top, one request at a time.** Go through each chain from the lowest request upward, and run steps 4 to 6 for one request before you touch the one above it.
   - First run `git merge-base --is-ancestor <old-base> <branch>`. When it fails, the branch no longer contains the old base, so an earlier run already rebased and pushed it. Skip the rebase, the check and the push. Only run the "Change target" call of step 6 when its base is still a merged branch, and go on to the next request.
   - Lowest marked request, or a request whose branch below was not rebased in this run: run `git rebase --onto <target> <old-base> <branch>`. `<target>` is `origin/<default>`, or `origin/<base>` when its base is an open request's branch.
   - A request above a branch that was rebased in this run: run `git rebase --onto <new-head-below> <old-head-below> <branch>`. Its new head is the new base and its old head is the old base.
   - On a conflict run `git rebase --abort`, report the conflict and stop for that chain (see "Stopping a chain" in step 6), because the requests above depend on it.
   - Note `<new-head>` as `git rev-parse HEAD`.
5. **Check with range-diff.**
   - Run `git range-diff <old-base>..<old-head> origin/<default>..<new-head>`. For a request above a branch rebased in this run, replace `origin/<default>` by that branch's new head and `<old-base>` by that branch's old head.
   - Read the status column of each pair.
     - `=` means the same patch.
     - `!` means a changed commit, `<` a dropped one and `>` an added one.
   - The restack is unchanged only when every pair shows `=`, the number of `=` pairs equals `git rev-list --count <old-base>..<old-head>` and that number is at least 1. An empty range-diff is never unchanged. Any `!`, `<` or `>` makes it changed.
6. **Publish.** Publish each request right after its check, base to top.
   - Unchanged restack, with no word:
     - Run `git push --force-with-lease=<branch>:<old-head> origin <new-head>:refs/heads/<branch>`.
     - If the lease fails because the remote head is no longer `<old-head>`, report it and stop the chain (see below).
     - When its base is a merged branch, run the "Change target" call to `<default>`. A request above keeps its base. When the call fails, report it and go on: the next run finds the base still merged, skips the rebase (step 4) and retries only the call.
   - Changed restack, with a new word:
     - Show the range-diff and publish nothing for that branch.
     - Stop the chain (see below).
     - Name a common confirmation word that differs from your previous prompt's, say "Reply with <word> to push this restack, or tell me what to change." and end the turn after the summary of step 9.
     - After the word, redo steps 4 to 6 for that request and push it with the same lease form.
   - A request above a waiting request is not published before the lower one. It waits, and the same stop shows again on the next run until the user answers, because step 2 marks it again.
   - Stopping a chain: at the first wait, lease failure or conflict, stop that chain.
     - Put back every request of the chain that is not published yet, the stopped one and every one above it, as it was: run `git switch --detach` when it is checked out, then `git branch -f <branch> <old-head>`.
     - Requests already published below it stay as pushed. The next run meets the same state and makes the same stop.
7. **Return.** Switch back to the branch noted in step 1 when it still exists, so that nothing after this step runs on a PR branch. Do this before the tidy-up.
8. **Tidy local branches.**
   - Move local `<default>` only when `origin/<default>` is a fast-forward of it.
     - When `<default>` is checked out, run `git merge --ff-only origin/<default>`.
     - When it is not checked out and is an ancestor of `origin/<default>` (`git merge-base --is-ancestor <default> origin/<default>`), run `git branch -f <default> origin/<default>`.
     - When local `<default>` has a commit that `origin/<default>` lacks, it has diverged. Leave it alone and say so.
   - For each local branch whose request merged, read the request's last head commit on the host (`gh pr list --head <branch> --state merged --json headRefOid`, or on GitLab `glab mr list --source-branch <branch> --merged -F json`, field `sha`).
     - Delete the local branch only when `git rev-parse <branch>` equals that commit. Use `git branch -D <branch>`, because a squash-merged branch is never an ancestor of `<default>` and `git branch -d` refuses it.
     - When the tip differs, the branch holds local commits that were never pushed. Keep it and name it.
     - Never delete the branch noted in step 1. Never delete a remote branch.
9. **Summarize.**
   - List what was restacked, what was pushed (each push with its lease and old head), and what was kept and why: a conflict, a moved remote, a changed pair waiting for the word, a diverged `<default>`, a branch with unpublished commits.
   - When nothing merged, say so in one line and that nothing changed.
   - Give the watcher line: `/loop <interval> /jois-git:land`. The user types it, and each run costs only reads when nothing merged.
   - Give the merge command for the user to run when a request is ready, and run none: `gh pr merge <n> -s` or on GitLab `glab mr merge <n> --squash`.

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
