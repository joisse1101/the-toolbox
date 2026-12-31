---
name: "JOIS: Write PR"
description: Open GitHub pull requests or GitLab merge requests from the team template, for the commits on the current branch grouped by concern, or with `stack [<branch> ...]` one for each branch of a stack. Start it only when the user asks for a PR or as the PR stage of /jois-code:run; it waits for the user's confirmation word before any push and never merges.
allowed-tools: Bash(git status:*), Bash(git branch:*), Bash(git log:*), Bash(git diff:*), Bash(git fetch:*), Bash(git ls-remote:*), Bash(git merge-base:*), Bash(git rev-parse:*), Bash(git switch:*), Bash(git cherry-pick:*), Bash(git push:*), Bash(git for-each-ref:*), Bash(git rev-list:*), Bash(git ls-tree:*), Bash(git show:*), Bash(git worktree list:*), Bash(git rebase:*), Bash(git range-diff:*), Bash(git cat-file:*), Bash(gh repo view:*), Bash(gh pr list:*), Bash(gh pr create:*), Bash(git remote get-url:*), Bash(gh auth status:*), Bash(glab auth status:*), Bash(glab repo view:*), Bash(glab mr list:*), Bash(glab mr create:*), Skill, AskUserQuestion
hooks:
  PreToolUse:
    - matcher: Bash
      hooks:
        - type: command
          command: >-
            powershell -NoProfile -Command "if ([Console]::In.ReadToEnd() -match '(gh|glab)(\.exe)?[\x22\x5C\s]+(pr\s+(merge|.*--auto)|mr\s+(merge|accept|.*--(auto-merge|when-pipeline-succeeds))|api\b.*merge)') { [Console]::Error.WriteLine('write-pr never merges: the user runs gh pr merge or glab mr merge'); exit 2 }"
metadata:
  version: "2.17.2"
  last_updated: "2026-12-31"
---

# Write PRs

Turn the commits on this branch into one or more PRs.

- The steps come first.
- The rules are in the sections below the steps: Guidelines, PR body template and Author Verification.

## Never

- Never merge.
  - This means no `gh pr merge`, no `glab mr merge` (or its alias `glab mr accept`), no `--auto`, `--auto-merge` or `--when-pipeline-succeeds`, no auto-merge and no merge through `gh api` or `glab api`.
  - A hook blocks all of these on both hosts.
  - The user merges.
- Never push or create anything before the user types the confirmation word.
- Never force-push.
- Never use the default branch as a PR head.
  - Commits made on it go to new branches (step 8).
- Never reset the default branch with `git reset`.
- Never reset it before every PR is opened (step 8).
- Never run a command the user has not agreed to.
  - The git commands of the Sync with the default branch section need no agreement, and neither do the documented tests and install of Missing verification.
  - Stack mode's moves and switches need none either.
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
   - Get the base with the "Default branch" call.
   - With the argument `stack`, follow the Stack mode section in place of steps 1 to 3.
   - On the base branch, carry on.
     - Its commits ahead of the remote go to new branches in step 8.
     - Step 2 stops if there are none.
   - On any other branch, first see whether it contains another unmerged local branch.
     - Run `git fetch`, then find the branches as Finding the branches in the Stack mode section says.
     - If it contains one, ask once with AskUserQuestion, and create nothing before the answer. Offer "Keep the branches as a stack (Recommended)" and "Group the commits by concern".
     - To keep the branches, follow the Stack mode section as `stack` with no names. To group by concern, go on with this step.
     - If it contains none, ask no question about a stack.
   - Then, on any other branch, run the "Existing request" call for `<branch>`.
     - If it shows a PR, report it and stop.
   - Note uncommitted changes (`git status --short`). They are not in any PR.
2. **Read.**
   - Run `git fetch`.
   - Then run `git log --reverse --format="%h %s" origin/<base>..HEAD`.
   - Then run `git diff --numstat origin/<base>...HEAD`.
   - Always use the remote base.
     - The local one may be behind and would count merged commits as part of this branch.
   - If `origin/<base>` does not exist, say so and stop.
   - If there are no commits, say so and stop.
   - Then run the Unarchived work section, before step 3.
   - Right after it, run the Sync with the default branch section, with `<base>` as `<default>`.
     - After a rebase, run the `git log` and `git diff --numstat` of this step again, because the commit ids and the size changed.
3. **Group by concern.**
   - Not in stack mode, which keeps one PR per branch.
   - Make one group per logical unit of work.
   - Refactors never share a group with features.
   - Test, docs and archive commits (the wiki commit of `/jois-code:archive`) join the group they describe.
     - They form their own group only when the whole branch is that kind of change.
   - Flag a group over about 400 changed lines.
   - A group that depends on no other group is based on `<base>` directly, so its PR is never part of a stack.
     - Only a group that depends on another group is based on the group before it.
   - Name each new branch as Branch names below says.
   - On a feature branch with one group, the PR head is the current branch under its existing name.
     - It is never renamed.
   - On the base branch every group, even one, gets a new branch.
4. **Scan each group's added lines.**
   - Block that group, naming the file, on any of these:
     - A secret or credential.
     - An `.env*` file.
     - A `*.pem` or `*.key` file.
     - Build output.
   - Warn, without blocking, on `console.log`, `print` or `debugger` calls and commented-out code.
5. **Classify, then gather verification.**
   - Decide for each group whether it needs no tests, as Needs no tests below says.
   - Skip those groups here: no test run and no question.
   - For every other group, gather verification as Author Verification below says.
     - The order is the slice's `validation.md` and `review.md`, an OpenSpec change's `tasks.md`, runs seen in this conversation, then the documented tests, which run without asking.
     - After a rebase in step 2, the documented tests run whatever the other sources record.
     - A failed run ends the turn here, as Missing verification says.
   - If a question is needed, ask it once for all those groups, in plain text, and end the turn.
   - Continue from the reply.
6. **Compose** each PR from the PR body template.
   - Title:
     - For a one-commit group, use the commit subject.
     - Otherwise write a new `type(scope): subject`, lowercase, imperative, with no period.
     - The squash merge makes it the commit on the base.
   - Summary leads with why.
   - Related Issues come from three places: `#n` or ticket ids in commit messages or the branch name, and the `issues` of the slices on the branch. Otherwise omit the section.
     - Slices: find them as Sources of a bullet says (a reduced slice holding only `ARCHIVED.md` and `source.json` counts). Read each one's `source.json` and take the full issue URLs in the `issues` of its stories. Read files only; make no tracker call for this.
     - An issue URL on this repository (same host and path as `origin`) gets `Closes #<n>` only when every story whose Notes hold the exact line `Source issue: <url>` is built. Otherwise it gets `Refs #<n>`. GitHub and GitLab use the same keywords.
     - Find those stories by plain-text search of `user-stories.csv` and `user-stories/proposals.csv` in every backlog under `.plans`. Make no tracker call.
     - A story is built when its Title is in the `source.json` of a slice on the branch or of an archived slice (a slice folder holding `ARCHIVED.md`, in `slices/<slice>/` or in `slices/archived/<slice>/`).
     - An issue URL on another repository gets `Refs <url>`, never `Closes`.
     - A commit message's own `Closes #<n>` stays in the body. When the slice rule would give `Refs #<n>` for it, warn in the presentation.
     - For every `Refs` that comes from the slice rule, and for every such warning, the presentation names the stories of that issue that are not built yet, by Title. The body does not name them.
   - Changes Made lists the group's commit subjects from `git log`.
   - A group that needs no tests:
     - Summary is one sentence.
     - The body has no testing block.
   - Any other group:
     - Tests lists the test files the group adds or changes, and their names.
     - Fill Author Verification and How to Test This PR as the Author Verification section says.
     - Never state a result no source records.
7. **Present and stop.**
   - Show the groups with their commits.
   - For each PR show:
     - The title.
     - The base.
     - The head.
     - The body.
     - The size.
     - Any warning or block, including any run reported as failed, timed out or out of date.
   - Show the warning lines of the Unarchived work section.
   - Show the result of the Sync with the default branch section: the up to date line, its warning, or the count of new commits, the old tip, the new tip and how to put the branch back.
   - On the base branch, also state: "After the PRs are pushed, local `<base>` is set to `origin/<base>`; your commits stay on the new branches."
   - For each group say whether it needs tests and why, in one line, so the author can reply that it does.
   - Tag each verification bullet and reviewer step with its source (Author Verification, Sources).
   - Name a common confirmation word that differs from your previous prompt's.
   - Say: "Reply with <word> to open these PRs, or tell me what to change."
   - Then end the turn and call no tool.
   - "Yes" or "looks good" is not the word.
   - After any change request, present again with a new word.
8. **Open** after the word, one group at a time, in dependency order.
   - Stack mode opens as its Opening the stack subsection says instead.
   - On the base branch with one group, when `git merge-base --is-ancestor origin/<base> <base>` succeeds:
     - Run `git switch -c <branch>`.
     - The commits and any uncommitted changes come along.
   - Any other group, including every group on a base branch that has diverged from the remote or has several groups:
     - Run `git switch -c <branch> origin/<base>`.
     - Then run `git cherry-pick` on its commits in order.
     - On a conflict, run `git cherry-pick --abort`.
     - Retry on the branch of the group it depends on, and base that PR on that branch.
     - A group that depends on no other group is never retried on another group's branch: base it on `origin/<base>`.
     - A group that is the only one on a feature branch needs neither.
   - Write the body, without the source tags, to a temporary file outside the repository.
     - Use the file-writing tool.
     - Use the session's scratch directory if it names one, otherwise the OS temp directory.
     - Never write it from a shell command and never put it inline in one.
     - The hook refuses any shell command whose text contains the merge words, and a body may contain them.
   - Run `git push -u origin <branch>`.
   - Then run the "Create" call with the base, head, title and body file.
     - On GitLab, add `--remove-source-branch=false` when this request is the base of another request of this run, so the project default cannot delete the branch the next one is based on.
     - Add no `--remove-source-branch` option for any other request, so the project default applies.
   - Record the number and URL.
   - If you started on a feature branch, return to it when done.
   - If you started on the base branch, reset it last.
     - Do this only when every push and every "Create" call succeeded.
     - Also require that every commit from step 2 belongs to a group whose PR was created.
     - Note `git rev-parse <base>`.
     - Switch to the last PR branch opened.
     - Then run `git branch -f <base> origin/<base>`.
     - Never use `git reset`. `branch -f` leaves the working tree and uncommitted changes alone.
     - If anything failed, leave `<base>` as it is and say so.
9. **Summarize** (below).

## Stack mode

Open one PR for each branch of a stack, with the branches as they are.

- This section takes the place of steps 1 to 3, and of steps 7 and 8 as Presenting the stack and Opening the stack say.
- Do not group commits by concern, and create or rename no branch.
- Moving a branch takes the place of the Sync with the default branch section.
- An open PR on one branch does not stop the command. The other branches still get theirs.

### Forms

- `stack <branch> ...` takes the named branches.
- `stack` with no names takes the current branch and every unmerged local branch whose tip it contains.

### Finding the branches

Below, `<base>` is the default branch.

1. Do the Host section and the login check, and get `<base>` with the "Default branch" call.
2. Run `git fetch`, so `origin/<base>` is the default branch as the host has it. Stop when `origin/<base>` does not exist. Note uncommitted changes (`git status --short`), which are not in any PR.
3. Stop, naming it, when a named branch does not exist or is the default branch. With no names, stop the same way when the current branch is the default branch, and stop when no branch is checked out.
4. List the candidates with `git for-each-ref --format="%(refname:short)" refs/heads`. The local `<base>` is never a member of a stack.
5. List the user's merged requests with their last head commit.
   - GitHub: `gh pr list --author "@me" --state merged --limit 30 --json number,headRefName,baseRefName,headRefOid`.
   - GitLab: `glab mr list --author <user> --merged -F json`, fields `iid`, `source_branch`, `target_branch` and `sha`. Take `<user>` from `glab auth status`.
6. A candidate is unmerged when both hold:
   - `git merge-base --is-ancestor <branch> origin/<base>` fails.
   - `git rev-parse <branch>` is not the last head commit of a merged request.

A named branch that is not unmerged gets no PR. Name it as already merged.

The base of a branch is the branch below it:

- Take the other unmerged local branches whose tip it contains: `git merge-base --is-ancestor <other> <branch>` succeeds.
- Of those, the base is the one with the highest `git rev-list --count origin/<base>..<other>`.
- With none, the base is the default branch.
- When a branch of the stack is at the same commit as another unmerged local branch, they cannot be ordered. Name both and stop.

Run the "Existing request" call for every branch of the stack and every base.

- A base that was not named and has no open PR is added to the stack, and so is its own base in the same way. Show each one as added.
- A branch with an open PR gets no second PR. It is a base only, and nothing below it is added.
- When `git rev-parse <branch>` of such a branch differs from `git rev-parse origin/<branch>`, hold back it and everything above it, and name `/jois-git:update-pr`.

A PR based on the default branch that no other branch of the stack is based on is marked "any order".

### Holding a branch back

A branch that is held back gets no PR, and neither does any branch above it. Name each with the reason. Branches that are not above it keep their PRs.

- **Unfinished:** `git log -1 --format=%s <branch>` holds the word `wip`, in any case.
- **Secret scan:** step 4 blocks it. Scan the added lines of `git diff <base ref>...<branch>`.
- **Unarchived work:** as below, when the user says to hold it back.

Run "Finding it" of the Unarchived work section for each branch, reading it as Reading each branch says. When work is pending, ask once with AskUserQuestion, naming every such branch and its work in that one question. Offer "Include the branches" and "Hold them back, with the branches above them". With no answer, push and create nothing and stop. Stack mode never starts an archive, whatever the Unarchived work section says about asking and archiving. Show its `Left unarchived: <names>` line for an included branch and its `Not built` warning lines as that section says.

### Reading each branch

Then run step 4 once for each branch that gets a PR, reading "group" as "branch", and gather its verification as step 5 says, but run and ask nothing yet. Read everything that step 6 needs, such as slices, scope, decisions and issues, now, before any move. The head is the branch under its own name, and the base is the one found above.

`<base ref>` is `origin/<base>` for a branch based on the default branch, and the lower branch otherwise. Until a branch is moved, its `<base ref>` is `<old-base>`, or the old tip below, as Moving a branch gives them, so merged commits are not listed again. Its PR is still based on the default branch when it is the lowest. Note `<tip>`, the commit id that `git rev-parse <branch>` prints, before anything changes a branch, and read every commit and file from that tip.

- Commits: `git log --reverse --format="%h %s" <base ref>..<branch>`.
- Size: `git diff --numstat <base ref>...<branch>`. Flag a branch over about 400 changed lines, and do not split it.
- A branch that holds more than one concern still gets one PR. Say in the presentation that it mixes concerns.

The shared sections (Unarchived work, PR body template, Author Verification) are written for one checked-out branch. Read them this way:

- `origin/<base>..HEAD` becomes `<base ref>..<branch>`, and `origin/<base>...HEAD` becomes `<base ref>...<branch>`.
- `HEAD` alone becomes `<tip>`, the branch's tip before any move, and `origin/<base>` in a commit check becomes `<base ref>`.
- List files with `git ls-tree -r --name-only <branch>` in place of a glob.
- Read a file with `git show <tip>:<path>`, never from the checked-out files.
- Give `git show` the commit id, because Git Bash on Windows rewrites `feat/a:.plans/x` as a file path and the call fails.
- A slice or change belongs to a PR when `git diff --name-only <base ref>...<branch>` touches its folder, in `slices/<slice>/` or in `slices/archived/<slice>/`, so a commit that only moves a slice counts. A PR lists no slice or change that only its base holds.
- A slice folder that git ignores as a whole is never touched by a diff. Such a slice belongs to the PR whose `<base ref>..<branch>` holds the commit its result file records. A copy of that commit counts too.
- A result file that git ignores is read from the worktree that has the branch checked out, when there is one (`git worktree list --porcelain`).
- A `chat` run counts only for the branch that was checked out when it ran.
- Tests run as Testing the stack says.

### Moving a branch

Stack mode moves branches before it presents the stack, in the local repository only, with no question. It pushes nothing. These moves take the place of the Sync with the default branch section, which is for one branch.

A stack here is a branch based on the default branch with every branch above it. Decide each one on its own, and move none for which no PR opens.

#### When a stack moves

Its lowest branch moves for either of two reasons. A merged base comes first.

- **Merged base.** The branch was built on a branch that has since been squash-merged, and still holds the merged commits. `/jois-git:land` cannot move it, because it looks only at open PRs. The branch is marked when all of these hold:
  - It has no PR.
  - Its base is the default branch.
  - It contains the last head commit of a merged request whose target was the default branch: `git merge-base --is-ancestor <commit> <branch>` succeeds.
  - That commit is not in the default branch: `git merge-base --is-ancestor <commit> origin/<base>` fails.
- **Behind.** `git merge-base --is-ancestor origin/<base> <branch>` fails.

For a merged base, `<old-base>` is that commit. Run `git fetch origin <commit>` once for such a commit that is missing locally (`git cat-file -e <commit>^{commit}` fails). With several, take the one with the highest `git rev-list --count origin/<base>..<commit>`. For a stack that is only behind, `<old-base>` is `git merge-base <branch> origin/<base>`. With neither reason, nothing moves. The branches above a moved branch move with it.

#### A stack that is only behind

Leave the whole stack as it is when one of these holds. Warn that `<base>` has moved and why the stack was left, and still open its PRs.

- A branch of it has an open PR. Name `/jois-git:update-pr`.
- A branch of it is on the remote, by either test under A stack with a merged base.
- `git rev-list --merges origin/<base>..<branch>` prints a commit for one of its branches.
- `git worktree list --porcelain` shows one of its branches checked out in another worktree. Name the worktree.
- A local branch outside the stack is built on one of its branches, because a move would strand it. `git branch --contains <branch> --format="%(refname:short)"` lists it, and its tip differs from that of `<branch>`. Name it.

#### A stack with a merged base

A branch is moved only when it was never pushed. Both must hold:

- `git ls-remote --heads origin <branch>` prints nothing.
- `git branch -r --contains <oldest>` lists nothing, where `<oldest>`, its oldest own commit, is the first line of `git rev-list --reverse <old-base>..<branch>` (for a branch above, the old tip below in place of `<old-base>`).

Hold back a branch and every branch above it in these cases, and say why:

- The branch was pushed. Never force-push it here. Print these commands for the user to run, and run none of them:
  1. `git fetch`
  2. `git rebase --onto origin/<base> <old-base> <branch>`
  3. `git push --force-with-lease origin <branch>`
- The branch holds a merge commit, or a local branch outside the stack is built on it.
- `git worktree list --porcelain` shows a branch of the stack checked out in another worktree. Name the worktree and hold back the whole stack.

#### Making the moves

Before the first move:

- Finish every read of Reading each branch.
- Note each branch's `<old tip>`.
- Note the starting branch with `git branch --show-current`, or the commit with `git rev-parse HEAD` when none is checked out.
- When a branch is going to move, run `git status --porcelain --untracked-files=no`. When it prints a line, name the files, move nothing and stop. Never stash, commit or discard them.

Take one branch at a time, the lowest first. A branch that was held back and sits above a moved one moves too, so that it stays on its stack.

1. Run `git rebase --onto origin/<base> <old-base> <branch>`. For a branch above a moved one, run `git rebase --onto <new tip below> <old tip below> <branch>`.
2. On a conflict, run `git rebase --abort`.
3. Note the new tip with `git rev-parse <branch>`.
4. Run `git range-diff <old-base>..<old tip> origin/<base>..<new tip>`. For a branch above, run `git range-diff <old tip below>..<old tip> <new tip below>..<new tip>`.
5. Keep the move only when every pair is `=` or `!`, none is `<` or `>`, the number of pairs equals `git rev-list --count` of the old range and that number is at least 1. Name each commit of a `!` pair, because its content changed.
6. On a conflict or a refused move, put the branch back: run `git switch --detach` when it is checked out, then `git branch -f <branch> <old tip>`. Hold back it and every branch above it, and say why. A commit that the default branch already holds is dropped by the rebase and shows as `<`.

A branch below that already moved stays moved. A later run cannot tell where a restored branch sat once the branch below has moved. So for such a branch, also print `git rebase --onto <branch below> <old tip below> <branch>` for the user to run before the command is run again.

A moved branch's `<base ref>` is now `origin/<base>`, or the new tip below. Read its commit list and size again from its new tip.

### Testing the stack

A top branch is one that no other branch of the stack is based on. A held-back branch is never a top, and does not count as based on anything. Run tests on top branches only, as Missing verification says, after the moves and before the presentation.

- A top branch needs tests when it, or a branch below it, needs tests.
- Pick the commands from the directories of `git diff --name-only origin/<base>...<branch>`, so the changes of the lower branches are tested too.
- A move counts as a rebase by the Sync with the default branch section, so the documented tests of a moved stack run whatever was recorded.
- In a stack that was not moved, a top branch with usable verification gets no run.
- Run `git switch <branch>` before the run, unless the branch is checked out.
- Do not switch when another worktree has the branch checked out, or when tracked files have uncommitted changes and it is not the current branch. Run nothing for it and ask what the user ran.
- Never switch the branch while a run is still going, also one in the background.
- After the runs, and also before stopping on a failed one, switch back to the starting branch, or with `git switch --detach <commit>`.
- A failed run stops the command before the confirmation word. Name each moved branch's old tip and how to put it back: `git switch --detach` when it is checked out, then `git branch -f <branch> <old tip>`.
- Do not ask what the user ran for a lower branch whose top branch was tested.

Then write each body, as step 6 says, from what was read before the moves and from these runs.

- The body of a lower branch says in Author Verification which branch was tested: `- **Tested:** not on this branch alone. The documented tests ran on <top branch>, which holds these commits.` When a run did not pass, say that too.
- The body of a moved branch says in Author Verification: `- **Moved:** this branch was moved onto <base> from <old tip>. Recorded results, such as a validation or a tasks.md result, are from before the move. Only the test runs of this command ran after it.` With a `!` pair, add `The move changed the content of <commits>.`

### Presenting the stack

This takes the place of step 7. Show everything in one message, in this order:

1. A table of the PRs, lowest first, with the columns order, head, base, size and warnings.
2. The branches held back, each with its reason.
3. The open PRs that are reused.
4. The branches that were added.
5. The branches that were moved, each with its old base, old tip and new tip, each `!` commit, and how to put it back: `git switch --detach` when it is checked out, then `git branch -f <branch> <old tip>`.
6. The stacks that were left although `<base>` has moved, each with its warning.
7. The branches that were tested and the outcome of each run.
8. Each PR as step 7 shows it: title, base, head, body, size, warnings, whether it needs tests, and the source tags. Add the warning lines of the Unarchived work section and any uncommitted changes.

Name one confirmation word for the whole stack, as step 7 says. Say: "Reply with <word> to open these PRs, or tell me what to change." Then end the turn and call no tool. Before that word, push nothing and create nothing. After any change request, show the whole stack again with a new word, and move nothing again. When no PR is left to open, say why, name the old tip of each moved branch and ask for no word.

### Opening the stack

This takes the place of step 8, and starts only after the word. It only pushes and creates. Take one branch at a time, the lowest first:

1. Run `git push -u origin <branch>`, with no switch.
2. Run the "Create" call with the base, head, title and body file. Write the body file as step 8 says. On GitLab, add `--remove-source-branch=false` to each request that another one is based on.

Stack mode resets no branch.

### When a step fails

- A refused push or a failed "Create" call opens nothing above that branch.
- Branches that are not above it go on.
- The branches above the failed one stay where the moves left them, on top of it, for the next run. Push none of them.
- The summary lists the PRs opened and the branches not opened, each with its reason.

A rerun continues from what is open on the host. A branch with an open PR is reused. A branch that was pushed and has no PR just gets its PR. The summary's merge-order rules apply to the whole stack: list each reused PR too, and give it "Merge, branch kept" when another PR is based on it.

## Final summary

List every PR opened.

- Give the number, title, URL and base of each.
- Put them in the order to merge.
  - Dependent PRs come in stack order.
  - Mark independent ones "any order".
- Give each a merge command for the user to run, and run none. Take it from the "Merge" rows of the Calls table.
  - A PR that no other opened PR is based on: "Merge, branch deleted" (`gh pr merge <n> -s -d`, or on GitLab `glab mr merge <n> --squash --remove-source-branch`).
  - A PR that another opened PR is based on: "Merge, branch kept" (`gh pr merge <n> -s`, or on GitLab `glab mr merge <n> --squash`), without the branch-deleting option.
    - Deleting its branch closes the PR based on it.
    - The host can then neither retarget nor reopen that PR.
- For a stack of dependent PRs, say that `/jois-git:land` restacks it after a base PR merges, and that the steps below are the manual way.
- For each later PR in a stack, list these steps for after its base PR merges, in this order:
  1. `git fetch`
  2. `git rebase --onto origin/<base> <earlier-branch> <branch>`
  3. Push with `--force-with-lease`.
  4. The "Change target" call (`gh pr edit <n> --base <base>`, or on GitLab `glab mr update <n> --target-branch <base>`).
  5. Delete the earlier branch with `git push origin --delete <earlier-branch>`.
- On GitLab, add this warning:
  - A project can delete the source branch when a merge request merges, by default.
  - Say to untick "Delete source branch" on the merge request that another one is based on, and on any branch the user will reuse.
- If the command reset the base branch, say so.
  - Give the old tip hash, which the reflog also keeps.
- Say which branch you are on now.
- If no PR was opened, say so and why.

## Guidelines

Read this while grouping commits and writing titles and bodies.

### Rule 1: Keep scope small and focused

- A PR solves one issue or implements one feature.
- Aim for under 200-400 changed lines.
  - Large PRs are hard to review and prone to bugs.
  - Past about 300 lines review quality drops sharply, so split into stacked or smaller PRs.
- Never combine refactoring or formatting with new feature logic in one PR.

### Rule 2: Descriptive titles and summaries

- Write the title in Conventional Commits form, lowercase and imperative, with no trailing period.
  - Example: `feat(auth): add oauth2 authentication flow`.
  - Example: `fix(cart): prevent negative item quantity on checkout`.
- Explain why the change was made. The diff already shows what changed.

### Rule 3: Self-review and verification

- Check the diff for accidental files (logs, `.env`, temp files) and debug output before opening.
- Say which tests were added or run, and whether manual testing was done.

### Rule 4: Clean commit history

- No vague commits (`fix bug`, `updates`, `wip`).
- Each commit is a logically complete step.
- Squash fixups and temporary commits before review.

### Hard rules

- Automated CI (formatting, lint, static analysis, type checks, tests) must pass.
  - A PR with failing tests cannot merge.
- Never commit API keys, `.env` files, credentials, build artifacts or system files such as `.DS_Store`.
- One logical unit of work per PR.
  - Refactoring and a new feature go in separate PRs.
- No direct commits to `main` or production branches.
  - Every change goes through a feature or bugfix branch and a PR with at least one human approval.

### Branch names

These rules apply to a branch this command creates.

- Format: `<type>/<ticket>-<slug>` when a commit message in the group or the current branch name references a ticket.
  - Otherwise use `<type>/<slug>`.
  - Never invent a ticket.
- Type: the commit type of the group's title.
  - It is one of `feat`, `fix`, `refactor`, `perf`, `style`, `docs`, `test`, `build`, `ci`, `chore` or `revert`.
  - Not `feature/` or `bugfix/`.
- Ticket: keeps the case the tracker writes (`PROJ-456`).
  - A GitHub issue `#123` becomes `123`.
- Slug: lowercase kebab-case of letters, digits and hyphens, two to four words, imperative (`add-oauth-login`).
  - Never a bare `fix`, `update` or `test`.
- Collision: check `git branch --list <name>` and `git ls-remote --heads origin <name>`.
  - If the name exists in either, propose another and never reuse it.
- Examples: `feat/add-oauth-login`, `fix/PROJ-456-prevent-negative-quantity`, `fix/123-checkout-crash`.

### Best practices

- Read your own diff on the platform before asking for review.
  - Look for debug logging, commented-out code and unintended files.
- Give the reasoning behind architectural decisions in the description.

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
