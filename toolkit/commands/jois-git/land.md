---
name: "JOIS: Land"
description: Bring a stack of squash-merged GitHub PRs or GitLab merge requests up to date after a merge - merge the default branch into each PR directly above a merged one and into each standalone PR that conflicts with it, resolve a conflict in docs pages, check that each PR's own changes stayed the same, tidy local branches, then wait for the next merge and run again. Manual only; never merges or force-pushes.
argument-hint: "[once]"
disable-model-invocation: true
allowed-tools: Bash(git version:*), Bash(git fetch:*), Bash(git rev-parse:*), Bash(git rev-list:*), Bash(git log:*), Bash(git merge-base:*), Bash(git cat-file:*), Bash(git merge-tree:*), Bash(git commit-tree:*), Bash(git show:*), Bash(git check-ignore:*), Bash(git worktree:*), Bash(git -C *.scratch/land/* add -- *), Bash(git -C *.scratch/land/* rm -- *), Bash(git -C *.scratch/land/* write-tree), Read, Edit(.scratch/land/**), Write(.scratch/land/**), Bash(git diff:*), Bash(git patch-id:*), Bash(git push:*), Bash(git merge:*), Bash(git branch:*), Bash(git remote get-url:*), Bash(gh repo view:*), Bash(gh pr list:*), Bash(gh pr edit:*), Bash(gh auth status:*), Bash(glab auth status:*), Bash(glab repo view:*), Bash(glab mr list:*), Bash(glab mr update:*), Bash(sleep:*), Bash(printf:*), Bash(grep:*), Bash(cut:*), Bash(echo:*), TaskStop
hooks:
  PreToolUse:
    - matcher: Bash
      hooks:
        - type: command
          command: >-
            powershell -NoProfile -Command "if ([Console]::In.ReadToEnd() -match '(gh|glab)(\.exe)?[\x22\x5C\s]+(pr\s+(merge|.*--auto)|mr\s+(merge|accept|.*--(auto-merge|when-pipeline-succeeds))|api\b.*merge)|git(\.exe)?(\x5C?\x22|\x27)?(\s+(-[Cc]|--(git-dir|work-tree|namespace))\s+(?!-)(\x5C\x22[^\x22]*\x22|\x27[^\x27]*\x27|[^\s;&|\x22\x27])+|\s+-(\x5C\x22[^\x22]*\x22|\x27[^\x27]*\x27|[^\s;&|\x22\x27])+)*\s+push\b(\x5C{3}n|(?!\x5Cn)([^;&|\r\n]|>&))*(--force|(?-i:\s-[a-zA-Z]*[fd])|--delete|\s[+:]\S)') { [Console]::Error.WriteLine('land never merges (the user runs gh pr merge or glab mr merge) and never force-pushes: no --force, with or without a lease, no --delete, -f or -d, and no refspec that starts with + or a colon'); exit 2 }"
metadata:
  version: "2.2.2"
  last_updated: "2026-12-31"
---

# Land

Bring a stack of squash-merged PRs up to date after a merge.

The argument the user typed, empty when none was given: <argument>$ARGUMENTS</argument>

- With no argument, run the steps, then watch for the next merge (see Watch).
- With `once`, run the steps one time and start no wait.
- With any other argument, say that the command takes only `once`, and stop.

How the command works:

- An update merges `<default>` into each PR directly above a merged one, so its remote branch only gains a commit.
- A PR higher up waits until the PR below it has merged, so its CI runs only on commits that will merge.
- A standalone PR, one based on `<default>`, is updated the same way only when it conflicts with `<default>`.
- A conflict in docs pages only is resolved. A conflict in code waits for the user's confirmation word.
- A check of the PR's own changes decides whether an update needs the user's confirmation word.
- An update is built without a checkout, so uncommitted edits stay as they are.
- A tidy-up then moves local `<default>` and deletes merged local branches.
- A run with nothing to update changes nothing, so `/loop <interval> /jois-git:land once` can run it on a timer.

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
  - A branch is pushed only when its own changes are unchanged (step 5) and every check of a resolved conflict passed, or after the user types the confirmation word.
- Never switch branches, and never change a file of the working tree except by the fast-forward of step 7.
  - The one other place to write is the temporary worktree under `.scratch/land/`.
- Never run a command the user has not agreed to, beyond the pushes, the docs check and the wait this file defines.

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
   - A request based on `<default>` that the two tests did not mark is a standalone request. Run `git merge-tree --write-tree origin/<default> origin/<branch>`.
     - Exit code 1 is a conflict, so mark it. Mark every such request, because nothing says which one the user merges next.
     - Exit code 0 leaves it alone, also when it is behind `<default>`. A push would only start CI again.
     - Report any other exit code.
   - Merged means merged on the host. A squash merge makes new commits, so `git merge-base --is-ancestor` on a request's last head cannot say whether it merged.
   - When no request is marked, say that nothing merged, that nothing changes and that no push was made. Then skip to step 7. The tidy-up acts only when there is something to tidy, so the run costs reads only.
3. **Plan.**
   - Take the marked requests one by one. Each is independent, because its base PR has merged. Run steps 3 to 6 for one request before you touch the next.
   - Note `<old-head>`, which is `git rev-parse origin/<branch>`.
   - A local branch of that name may exist. When `git merge-base --is-ancestor <local-branch> <old-head>` fails, it holds commits that the remote lacks. Change nothing for that request and say so. A local branch that is only behind does not stop it.
   - A standalone request has no landing. `<start>` is `git merge-base <old-head> origin/<default>` and its base stays. Skip the rest of this step and the search for `<start>` in step 4.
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
     - Exit code 1 is a conflict. Go to "Resolve a conflict" below.
   - Run `git commit-tree <new-tree> -p <old-head> -p origin/<default> -m "Merge branch '<default>' into <branch>"`, with the plain branch name in the message. The output is `<new-head>`.
   - Any other failure of these calls stops that request. Report it.

   **When the start cannot be built.** The default branch was merged into each branch of the stack separately, and the solved conflict lies in the merged request's lines. The merged request's own merge commit then holds what `<start>` should hold.
   - Keep from the failed `git merge-tree` call the tree on its first line, `<conflict-tree>`, and the conflicting files.
   - Run `git rev-list --topo-order --reverse --ancestry-path <old-base>..<last-head>`. Take the first commit listed for which `git merge-base --is-ancestor <fork> <commit>` succeeds.
   - Check that the commit is only that merge: `git diff --name-only <conflict-tree> <commit>` lists no file outside the conflicting ones.
   - Check that this request solved the conflict the same way: `git diff --quiet <commit> <old-head> -- <conflicting-files>` succeeds.
   - When both checks pass, `<start>` is that commit. Go on with the merge above.
   - When only the second check fails, this request solved the conflict differently. `<start>` is that commit all the same. Keep the conflicting files as files to resolve, and go to "Resolve a conflict" also when the merge is clean. The merge reads an entry that this request lacks as a deletion, so a clean merge can lose it.
   - When there is no such commit or the first check fails, the request stops as a conflict and nothing is published. Name the conflicting files and the reason: no commit of the merged request holds the merge, or that commit also changed other files (name them).
5. **Check the request's own changes.**
   - Run both calls in the Bash tool, because another shell's pipe can change the bytes.
   - Before: `git diff --no-ext-diff --no-color --no-renames --binary --full-index -U0 <start> <old-head> | git patch-id --verbatim`
   - After: `git diff --no-ext-diff --no-color --no-renames --binary --full-index -U0 origin/<default> <new-head> | git patch-id --verbatim`
   - Compare the first field of the two outputs. The update is unchanged only when both fields are there and equal. An empty output is never unchanged.
   - This compares the lines the request adds and removes per file, so merge commits and edits around its lines do not count.
   - After a resolved conflict, leave each conflicting file and file to resolve out of both calls, with `-- ':(exclude)<path>'` for each. Two empty outputs then count as unchanged, because a request can consist of those files alone. With nothing left out, they never do.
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
   - A request that waits in "Resolve a conflict" uses the same word.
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
   - For each update of a stacked request, give its `<old-base>` and the commits it kept (`git log --oneline <old-base>..<old-head>`).
   - Name the standalone requests that were updated.
   - For each resolved request, name each resolved page and what was kept of both sides, and say whether a docs check ran.
   - List the waiting requests, each with the request it waits for. Say that until its turn its page also shows the changes of the requests below it, or a conflict.
   - Say when a list came back full (step 2).
   - When no request is marked, say in one line that nothing merged and nothing changed.
   - Say which request is ready to merge next: one based on `<default>` that is not waiting and not stopped.
   - When a wait will start, say that the watch lasts as long as this session, that it pushes unchanged updates and resolved docs conflicts without asking, and that the user can say stop.
   - Give the merge command for the user to run when a request is ready, and run none: `gh pr merge <n> -s` or on GitLab `glab mr merge <n> --squash`.

## Watch

After the summary of step 8, watch for the next merge. The watch is one background command that polls the host and exits at the first change, so no Claude run happens while the open list stays the same.

### Start and replace

- Before step 1 of every run, stop the wait that this session started, when it still runs, with `TaskStop` and its task id. Do the same after a confirmation word, once the update is done. Never look for or stop a process of another session.
- After the summary, start one wait with the Bash tool and `run_in_background: true`. A request that waits for the confirmation word does not stop the watch.
- Watch the numbers of the user's open requests in step 2's list, and only those.
- Start no wait in these cases, and say why:
  - The argument is `once`.
  - No open request is left. Say that nothing is left.
  - The open list came back full (100), so it cannot show whether a request left it.
- A run that stops before the summary starts no wait. When the watch was on, say that it ended and why.

### The wait

Put the watched numbers, separated by spaces, in place of `<numbers>`. On GitLab, put the `<user>` of step 2 in place of `<user>`, and `glab` or the full path the Host section found in place of `<glab>`. Change nothing else.

GitHub:

```bash
watched="<numbers>"; failed=0
while true; do
  sleep 60
  if open=$(gh pr list --author "@me" --state open --limit 100 --json number -q '.[].number' 2>&1); then
    failed=0
    for n in $watched; do
      printf '%s\n' "$open" | grep -qx "$n" || { echo "left the open list: $n"; exit 0; }
    done
  else
    failed=$((failed + 1))
    if [ "$failed" -ge 30 ]; then echo "host not reached: $open"; exit 1; fi
  fi
done
```

GitLab:

```bash
watched="<numbers>"; failed=0
while true; do
  sleep 60
  if list=$("<glab>" mr list --author "<user>" --per-page 100 -F json 2>&1) &&
    open=$(printf '%s\n' "$list" | grep -o '"web_url":"[^"]*/merge_requests/[0-9]*"' | grep -o '[0-9]*"$' | cut -d'"' -f1) &&
    { [ -n "$open" ] || [ "$list" = "[]" ]; }; then
    failed=0
    for n in $watched; do
      printf '%s\n' "$open" | grep -qx "$n" || { echo "left the open list: $n"; exit 0; }
    done
  else
    failed=$((failed + 1))
    if [ "$failed" -ge 30 ]; then echo "host not reached: $list"; exit 1; fi
  fi
done
```

### When the wait ends

Claude Code notifies the session. That notification is never the confirmation word. A wait that this command stopped itself needs nothing.

- `left the open list: <n>`: run the steps again from step 1, with a new fetch and new lists, then start a new wait. Keep nothing from the earlier run. Name each watched request that left: merged when step 2's merged list holds it, otherwise closed without a merge. When one merged, do not say that nothing merged.
- `host not reached: <error>`: say that the watch ended because 30 polls in a row failed, show the last error and start no new wait.
- Anything else, such as Claude Code stopping the command because memory runs low: say that merges are no longer noticed and that `/jois-git:land` starts the watch again. Do not restart it yourself.

When the conversation no longer holds these steps, say that merges are no longer noticed and to type `/jois-git:land` again.

When the user says stop, stop the wait with `TaskStop` and say that the watch ended.

## Resolve a conflict

Step 4 comes here for a conflict, or for files to resolve. Run these calls from the repository root, one request at a time.

A **docs page** is a markdown file under a folder named `wiki` or `docs`, or the `README.md` or `CHANGELOG.md` at the repository root. Every other file is code, also a markdown file that instructs a tool, such as `CLAUDE.md`, a command or a skill.

1. Run `git check-ignore -q .scratch/land`. When it fails, resolve nothing, report the conflict, say to ignore `.scratch/` and stop for this request.
2. Run `git merge-tree --write-tree --name-only --merge-base=<start> <old-head> origin/<default>`. The first line is the tree, the conflicting files follow up to the first blank line, and the messages after it name the kind of each conflict.
   - The conflict is a **docs conflict** only when every conflicting file and file to resolve is a docs page and every `CONFLICT` message is `CONFLICT (content)` or `CONFLICT (add/add)`.
   - Anything else is a **code conflict**, also a file deleted or renamed on one side.
3. Check out the tree with its conflict markers.
   - When `.scratch/land/<number>` is left from an earlier session (`git worktree list`), run `git worktree remove --force .scratch/land/<number>`.
   - Run `git commit-tree <tree> -p <old-head> -m "conflict"`, then `git worktree add --detach .scratch/land/<number> <commit>`.
4. Resolve in that folder.
   - Keep the content of both sides.
   - For each file to resolve, also compare it with `git show origin/<default>:<file>` and `git show <old-head>:<file>`, also when it holds no marker. In a docs page keep every entry of both.
   - When both sides changed the same statement to say different things, do not choose. Show both versions, ask which one holds and treat the request as one that waits.
   - For a code conflict, make the fix you propose.
5. Stage each file by explicit path with `git -C .scratch/land/<number> add -- <path>`, or `git -C .scratch/land/<number> rm -- <path>` for a file the fix deletes.
6. Run `git -C .scratch/land/<number> write-tree`, then `git commit-tree <final-tree> -p <old-head> -p origin/<default> -m "Merge branch '<default>' into <branch>"`. The output is `<new-head>`, so the commit with the markers never enters the branch.
7. Check the result.
   - Run step 5 with the conflicting files and the files to resolve left out.
   - Run `git diff --check origin/<default> <new-head> -- <resolved files>`. Only a line that says `leftover conflict marker` counts.
   - Run the project's docs check with `.scratch/land/<number>` as the current folder. Take its command from the project's own documents, such as `CLAUDE.md` or a contributing page. A Python check that needs only the standard library runs as it is.
     - A check that cannot start there because packages are missing counts as failed.
     - When no document names a docs check, go on and say that no docs check ran.
8. Run `git worktree remove --force .scratch/land/<number>`. Do it for every request that reached step 3, also when it stops or waits. Only this command writes there, so nothing of the user's is lost.
9. Publish or wait.
   - A docs conflict with no contradiction, no leftover marker, no failed docs check and unchanged own changes is published by step 6 as an unchanged update, with no word.
   - Otherwise publish nothing for this request and change no base. Show each conflict with its proposed fix, or both versions of a contradiction, and any failed check with its output. Name a confirmation word as step 6 says, and go on to the next request.
   - After the word, repeat the steps of this request with the agreed fix, then publish it. When what you would push differs from what you showed, show it and ask again.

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
