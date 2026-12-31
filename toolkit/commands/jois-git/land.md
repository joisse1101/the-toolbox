---
name: "JOIS: Land"
description: Bring a stack of squash-merged GitHub PRs or GitLab merge requests up to date after a merge - merge the default branch into each PR directly above a merged one, check that its own changes stayed the same, tidy local branches. Manual only; never merges or force-pushes.
disable-model-invocation: true
allowed-tools: Bash(git version:*), Bash(git fetch:*), Bash(git rev-parse:*), Bash(git rev-list:*), Bash(git log:*), Bash(git merge-base:*), Bash(git cat-file:*), Bash(git merge-tree:*), Bash(git commit-tree:*), Bash(git diff:*), Bash(git patch-id:*), Bash(git push:*), Bash(git merge:*), Bash(git branch:*), Bash(git remote get-url:*), Bash(gh repo view:*), Bash(gh pr list:*), Bash(gh pr edit:*), Bash(gh auth status:*), Bash(glab auth status:*), Bash(glab repo view:*), Bash(glab mr list:*), Bash(glab mr update:*)
hooks:
  PreToolUse:
    - matcher: Bash
      hooks:
        - type: command
          command: >-
            powershell -NoProfile -Command "if ([Console]::In.ReadToEnd() -match '(gh|glab)(\.exe)?[\x22\\\s]+(pr\s+(merge|.*--auto)|mr\s+(merge|accept|.*--(auto-merge|when-pipeline-succeeds))|api\b.*merge)|git(\.exe)?\s+push\b(\x5C{3}n|(?!\x5Cn)([^;&|\r\n]|>&))*(--force|(?-i:\s-[a-zA-Z]*[fd])|--delete|\s[+:]\S)') { [Console]::Error.WriteLine('land never merges (the user runs gh pr merge or glab mr merge) and never force-pushes: no --force, with or without a lease, no --delete, -f or -d, and no refspec that starts with + or a colon'); exit 2 }"
metadata:
  version: "2.0.0"
  last_updated: "2026-12-31"
---

# Land

Bring a stack of squash-merged PRs up to date after a merge.

- An update merges `<default>` into each PR directly above a merged one, so its remote branch only gains a commit.
- A PR higher up waits until the PR below it has merged, so its CI runs only on commits that will merge.
- A check of the PR's own changes decides whether an update needs the user's confirmation word.
- An update is built without a checkout, so uncommitted edits stay as they are.
- A tidy-up then moves local `<default>` and deletes merged local branches.
- A run with nothing merged only reads, so `/loop <interval> /jois-git:land` can run it on a timer.

## Never

- Never merge a PR.
  - This means no `gh pr merge`, no `glab mr merge` (or its alias `glab mr accept`), no `--auto`, `--auto-merge` or `--when-pipeline-succeeds`, no auto-merge and no merge through `gh api` or `glab api`.
  - A hook blocks all of these on both hosts.
  - The user merges.
- Never force-push.
  - This means no `--force`, no `--force-with-lease`, no `-f` and no refspec that starts with `+`.
  - A hook blocks all of these.
- Never delete a remote branch.
  - This means no `git push --delete` and no `git push origin :<branch>`.
  - Deleting a base branch closes the requests based on it on GitLab, and the host's "delete source branch" option is the user's choice.
- Never push before the check.
  - A branch is pushed only when its own changes are unchanged (step 5), or after the user types the confirmation word.
- Never switch branches, and never change a file of the working tree except by the fast-forward of step 7.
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
   - Run `git version`. Below 2.40, say that the update needs Git 2.40 or newer, change nothing and stop.
   - Then follow the Host section: read and classify the host, find `glab` if needed, then run the login check. Use that host's column of the Calls table for every call below.
   - Get the default branch with the "Default branch" call. Below it is `<default>`.
   - Run `git fetch`.
2. **List the stacks.**
   - List the user's open requests with their number, head branch, base branch and head commit.
     - GitHub: `gh pr list --author "@me" --state open --limit 100 --json number,headRefName,baseRefName,headRefOid`.
     - GitLab: `glab mr list --author <user> --per-page 100 -F json`, fields `iid`, `source_branch`, `target_branch` and `sha`. Take `<user>` from `glab auth status`.
   - List the user's merged requests the same way, with their head branch, base branch, last head commit and merge commit.
     - GitHub: `gh pr list --author "@me" --state merged --limit 100 --json number,headRefName,baseRefName,headRefOid,mergeCommit`. The merge commit is `mergeCommit.oid`.
     - GitLab: `glab mr list --author <user> --merged --per-page 100 -F json`, fields `iid`, `source_branch`, `target_branch`, `sha`, `squash_commit_sha` and `merge_commit_sha`. The merge commit is `squash_commit_sha`, or `merge_commit_sha` when that is empty.
   - A list that holds 100 requests came back full. Say in the summary which list it was and that a request beyond it could be missing.
   - Count a merged request as a landing only when both hold:
     - Its base branch was `<default>`. A request merged into another feature branch is not a landing.
     - No open request has the same head branch name. That name was reused for new work.
   - Build each chain of bases: a request whose base branch is the head branch of another open request sits above it.
   - A request whose base is the head branch of another open request is never marked. List it as waiting for that request.
   - Fetch each landing's `<last-head>` and `<merge-commit>` as the Old base section says.
   - From here on, `<branch>` in a test of a request's commits, also in the Old base section, means `origin/<branch>`.
   - A request is marked for an update when either holds:
     - Its base branch is the head branch of a landing, so its base PR has merged on the host.
     - Its base branch is `<default>`, because the host changed it, and it still shares a commit with a landing. That is so when, for some landing whose merge commit the branch does not hold (`git merge-base --is-ancestor <merge-commit> <branch>` fails), the result of `git merge-base <last-head> <branch>` is not an ancestor of `origin/<default>`.
   - When a landing's commit cannot be fetched, leave that landing out of the second test and name it in the summary.
   - Merged means merged on the host. A squash merge makes new commits, so `git merge-base --is-ancestor` on a request's last head cannot say whether it merged.
   - When no request is marked, say that nothing merged, that nothing changes and that no push was made. Then skip to step 7. The tidy-up acts only when there is something to tidy, so the run costs reads only.
3. **Plan.**
   - Take the marked requests one by one. Each is independent, because its base PR has merged. Run steps 3 to 6 for one request before you touch the next.
   - Note `<old-head>`, which is `git rev-parse origin/<branch>`.
   - A local branch of that name may exist. When `git merge-base --is-ancestor <local-branch> <old-head>` fails, it holds commits that the remote lacks. Change nothing for that request and say so. A local branch that is only behind does not stop it.
   - First apply "Already restacked" of the Old base section to the landing of the request's base branch. When `origin/<branch>` holds its merge commit, do no merge, no check and no push. Only run the "Change target" call to `<default>` when the base is still the merged branch, and go on to the next request.
   - Otherwise find `<old-base>` by the Old base section. It is not `origin/<base>`.
   - When that section gives no certain answer, do as it says for that request and ask in the summary. When the user names a commit, use it as `<old-base>` and run steps 4 to 6 for that request. It needs the confirmation word, even when step 5 shows it unchanged.
4. **Merge, without a checkout.**
   - `<last-head>` below is that of the landing that gave `<old-base>`.
   - Find `<start>`, the common starting point of the merge:
     - `<fork>` is `git merge-base <old-head> origin/<default>`.
     - When `git merge-base --is-ancestor <fork> <old-base>` succeeds, `<start>` is `<old-base>`.
     - Otherwise run `git merge-tree --write-tree --name-only <old-base> <fork>`. On exit code 0, the first line is a tree, and `<start>` is the output of `git commit-tree <tree> -p <old-base> -p <fork> -m "start"`.
     - On exit code 1, go to "When the start cannot be built".
   - Run `git merge-tree --write-tree --name-only --merge-base=<start> <old-head> origin/<default>`.
     - On exit code 0, the first line is `<new-tree>`.
     - Exit code 1 is a conflict. The lines after the first, up to the blank line, name the conflicting files. Report them, publish nothing for this request and stop for it.
   - Run `git commit-tree <new-tree> -p <old-head> -p origin/<default> -m "Merge branch '<default>' into <branch>"`, with the plain branch name in the message. The output is `<new-head>`.
   - Any other failure of these calls stops that request. Report it.

   **When the start cannot be built.** The default branch was merged into each branch of the stack separately, and the solved conflict lies in the merged request's lines. The merged request's own merge commit then holds what `<start>` should hold.
   - Keep from the failed `git merge-tree` call the tree on its first line, `<conflict-tree>`, and the conflicting files.
   - Run `git rev-list --topo-order --reverse --ancestry-path <old-base>..<last-head>`. Take the first commit listed for which `git merge-base --is-ancestor <fork> <commit>` succeeds.
   - Check that the commit is only that merge: `git diff --name-only <conflict-tree> <commit>` lists no file outside the conflicting ones.
   - Check that this request solved the conflict the same way: `git diff --quiet <commit> <old-head> -- <conflicting-files>` succeeds.
   - When both checks pass, `<start>` is that commit. Go on with the merge above.
   - When there is no such commit or a check fails, the request stops as a conflict and nothing is published. Name the conflicting files and the reason: no commit of the merged request holds the merge, that commit also changed other files (name them), or this request solved the conflict differently.
5. **Check the request's own changes.**
   - Run both calls in the Bash tool, because another shell's pipe can change the bytes.
   - Before: `git diff --no-ext-diff --no-color --no-renames --binary --full-index -U0 <start> <old-head> | git patch-id --verbatim`
   - After: `git diff --no-ext-diff --no-color --no-renames --binary --full-index -U0 origin/<default> <new-head> | git patch-id --verbatim`
   - Compare the first field of the two outputs. The update is unchanged only when both fields are there and equal. An empty output is never unchanged.
   - This compares the lines the request adds and removes per file, so merge commits and edits around its lines do not count.
6. **Publish.** Publish each request right after its check.
   - Unchanged update, with no word:
     - First run the "Change target" call to `<default>`. Skip it when the base already is `<default>`. When it fails, do not push, stop for that request and report the failure.
     - Then run `git push origin <new-head>:refs/heads/<branch>`. Git refuses it when somebody else pushed to the branch.
     - When the push is refused or fails, run "Change target" back to the old base branch, only when this run changed it. Then stop for that request and report it. When the call back fails too, report that as well.
     - The base changes first because a push while the PR still conflicts with its old base can start no CI run.
     - After the push, when the local `<branch>` exists and `git rev-parse <branch>` equals `<old-head>`, run `git branch -f <branch> <new-head>`.
     - Git refuses that for a branch checked out in any worktree. Then, and for a local branch that was behind `<old-head>`, leave it and name `git pull --ff-only` for it.
   - Changed update, or an `<old-base>` the user named, with a new word:
     - Show the request's own changes before and after, from `git diff <start> <old-head>` and `git diff origin/<default> <new-head>`, and say where they differ.
     - Publish nothing for that branch, so its base does not change either, and stop for that request.
     - Name a common confirmation word that differs from your previous prompt's, say "Reply with <word> to push this update, or tell me what to change." and end the turn after the summary of step 8. One word covers every update shown.
     - After the word, redo steps 3 to 6 for that request and publish it as an unchanged update.
   - Stopping a request: a conflict, a wait, a failed base change or a failed push stops only that request.
     - No local branch and no file has changed for it, so there is nothing to put back.
     - The other marked requests go on. The next run meets the same state and makes the same stop.
7. **Tidy local branches.**
   - Move local `<default>` only when `origin/<default>` is a fast-forward of it.
     - When `<default>` is checked out here (`git branch --show-current`), run `git merge --ff-only origin/<default>`. Git refuses it when it would overwrite an uncommitted edit. Then say so.
     - When it is not checked out here and is an ancestor of `origin/<default>` (`git merge-base --is-ancestor <default> origin/<default>`), run `git branch -f <default> origin/<default>`. When git refuses, say why.
     - When local `<default>` has a commit that `origin/<default>` lacks, it has diverged. Leave it alone and say so.
   - For each local branch whose request merged, read the request's last head commit on the host (`gh pr list --head <branch> --state merged --json headRefOid`, or on GitLab `glab mr list --source-branch <branch> --merged -F json`, field `sha`).
     - Delete the local branch only when `git rev-parse <branch>` equals that commit. Use `git branch -D <branch>`, because a squash-merged branch is never an ancestor of `<default>` and `git branch -d` refuses it.
     - When the tip differs, the branch holds local commits that were never pushed. Keep it and name it.
     - Git refuses to delete a branch that is checked out in any worktree. Keep it and name it. Never delete a remote branch.
8. **Summarize.**
   - List what was updated, what was pushed (each push with its old head and new head), and what was kept and why: a conflict, a start that could not be built, a moved remote, a failed base change, a changed update waiting for the word, an old base that is not certain, a diverged `<default>`, a branch with unpublished commits.
   - Name each local branch that was not moved, with `git pull --ff-only`.
   - For each update, give its `<old-base>` and the commits it kept (`git log --oneline <old-base>..<old-head>`).
   - List the waiting requests, each with the request it waits for. Say that until its turn its page also shows the changes of the requests below it, or a conflict.
   - Say when a list came back full (step 2).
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
