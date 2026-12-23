---
name: "JOIS: Triage"
description: "Measure the review comments on the PR of a slice against its frozen stories and the project's rules, sort each one as a bug, a quality issue, a story change or new scope, each with evidence, record them in review-comments.md, draft stories for a story change or new scope through jois-story-propose, and draft one reply per comment that is posted only after the user types a confirmation word. Takes an optional PR number. For a slice that archive reduced to its record, restores the working files from their backup first and removes them again when nothing is left to fix. Never merges, pushes, commits, edits code or resolves a thread"
disable-model-invocation: true
allowed-tools: Skill, Read, Glob, Grep, Bash(node *jois-story-plan*remove-working-files.mjs*), Bash(node *jois-story-plan*move-archived-slices.mjs*), Write(**/slices/*/review-comments.md), Edit(**/slices/*/review-comments.md), Write(.scratch/**), AskUserQuestion, Bash(git branch --show-current:*), Bash(git remote get-url:*), Bash(git merge-base:*), Bash(gh api:*), Bash(gh pr view:*), Bash(gh pr list:*), Bash(gh auth status:*), Bash(glab api:*), Bash(glab mr view:*), Bash(glab mr list:*), Bash(glab auth status:*)
hooks:
  PreToolUse:
    - matcher: Bash
      hooks:
        - type: command
          command: >-
            powershell -NoProfile -Command "if (([Console]::In.ReadToEnd() | ConvertFrom-Json).tool_input.command -match '(gh|glab)(\.exe)?[\x22\s]+(pr\s+(merge|.*--auto)|mr\s+(merge|accept|.*--(auto-merge|when-pipeline-succeeds))|api\b.*(merge(?!_requests)|resolveReviewThread|resolved=true|(-X|--method)[\s=]*(DELETE|PATCH|PUT)\b))') { [Console]::Error.WriteLine('triage never merges, resolves a thread or deletes'); exit 2 }"
metadata:
  version: "1.1.0"
  last_updated: "2026-12-23"
---

# Triage

Measure the comments on the PR of one slice against the slice's frozen stories and the project's rules, so a reviewer's request grows the scope only through a story the user approves and a real defect goes back through `/jois-code:run`.

Type it after a review arrives. The argument is an optional PR number. The command reads the host, writes one local file of its own and replies only after the user's word. It fixes nothing: the fix stays in `/jois-code:apply`.

## Files this command writes

This command writes one file in the slice folder:

- `review-comments.md`: one entry per sorted comment

It writes no other file in the slice folder itself and never stages this one. For a reduced slice, `remove-working-files.mjs` brings the slice's working files back and removes them again, and `move-archived-slices.mjs` moves the folder back to the archived slices (see Finding the slice and Removing the restored files). Each reply body goes to the one file `.scratch/triage-reply.md`, outside the slice folder, overwritten for each reply. `/jois-code:archive` removes it with the other working files when it runs, after a local backup, and `/jois-code:apply` in fix mode marks an entry `fixed` in it. The lifecycle of each file is in [the file table](../../skills/jois-story-plan/references/plans-files.md).

## Never

- Never merge.
  - This means no `gh pr merge`, no `glab mr merge` (or its alias `glab mr accept`), no `--auto`, `--auto-merge` or `--when-pipeline-succeeds`, and no merge through `gh api` or `glab api`.
  - A hook blocks all of these on both hosts. It reads only the Bash command of the call, not its description.
- Never push.
- Never commit.
- Never edit code. A fix is `/jois-code:apply` work.
- Never resolve a thread. The hook also blocks `resolveReviewThread`, `resolved=true` and any `-X` or `--method` of DELETE, PATCH or PUT on `gh api` and `glab api`, so triage never deletes or edits a comment either.
- Never post a reply before the user types the confirmation word, and never post a reply the user did not see.
- Never put a reply body inline in a shell command. Pass it from a file.
- Never grow the scope on a guess (see Sorting).
- Never write a story. `jois-story-propose` writes it after its own yes or no.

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

Use the column for the host. The steps name a call generically and point here. `<owner>/<repo>` is the path of `origin`, and `<project>` is that path with `/` written as `%2F`.

| Call | GitHub | GitLab |
|---|---|---|
| Login check | `gh auth status` | `glab auth status --hostname <host>` |
| Open request of the branch | `gh pr list --head <branch> --state open --json number` | `glab mr list --source-branch <branch>` (open is the default) |
| View | `gh pr view <n> --json number,body,headRefName,baseRefName` | `glab mr view <n> -F json` (the branch is `source_branch`) |
| Review comments | `gh api repos/<owner>/<repo>/pulls/<n>/comments --paginate` | `glab api projects/<project>/merge_requests/<n>/discussions --paginate` |
| Review summaries | `gh api repos/<owner>/<repo>/pulls/<n>/reviews --paginate` | none: GitLab has no review summary, and the text of a review is a note of the discussions call |
| Conversation comments | `gh api repos/<owner>/<repo>/issues/<n>/comments --paginate` | the same discussions call, whose `individual_note` entries are the conversation comments |
| User | `gh api user` (answers `login`) | `glab api user` (answers `username`) |
| Resolved threads | `gh api graphql -f query='query($o:String!,$r:String!,$n:Int!,$a:String){repository(owner:$o,name:$r){pullRequest(number:$n){reviewThreads(first:100,after:$a){pageInfo{hasNextPage endCursor} nodes{isResolved comments(first:100){nodes{databaseId}}}}}}}' -f o=<owner> -f r=<repo> -F n=<n>` (add `$a:String` to the query variables; repeat with `-f a=<endCursor>` while `pageInfo.hasNextPage` is true) | the `resolved` field of each note in the discussions call |
| Reply to a review comment | `gh api repos/<owner>/<repo>/pulls/<n>/comments/<id>/replies -F body=@<path>` | `glab api -X POST projects/<project>/merge_requests/<n>/discussions/<discussion id>/notes -F body=@<path>` |
| Reply to a conversation comment | `gh api repos/<owner>/<repo>/issues/<n>/comments -F body=@<path>` | the same reply call with the `<discussion id>` of the comment |

The hook refuses any `api` call whose command holds the word merge, except the path segment `merge_requests`, so the GitLab calls above pass and a merge endpoint such as `.../merge_requests/<n>/merge` does not. It also refuses the thread-resolving and deleting calls named under Never. The body of a reply always comes from a file: never pass it with `--body`, `-f body=` or `--field` text.

## Finding the slice

The argument is an optional PR number. Start with the Host section: read and classify the host, find `glab` if needed, then run the login check.

1. **Find the PR.**
   - With a PR number, run the "View" call for it. Compare its head branch (`headRefName`, on GitLab `source_branch`) with `git branch --show-current`. When they differ, say which branch the PR is on and that it must be checked out first, read no comment and stop.
   - Without one, run `git branch --show-current` and the "Open request of the branch" call. When there is none, say There is no open PR, read no comment and stop.
2. **Find the slice.**
   - A slice is in `slices/<slice>/` or in `slices/archived/<slice>/`. Its name is the folder that directly holds its files, never `archived`.
   - Read the PR body's Scope subsection. Each block in it is headed by the slice name, as `/jois-git:write-pr` writes it. The slice names of those blocks are the matches.
   - Find the folder of each match with Glob `**/slices/**/<slice>/source.json`, which covers both places.
   - When the body has no Scope subsection or no block, fall back to the slice folders whose commits are on the branch. Glob `**/slices/**/validation.md`, `**/slices/**/validation.partial.md`, `**/slices/**/review.md` and `**/slices/**/ARCHIVED.md` from the project root. Drop every path that holds `.trees/`, `.scratch/`, `node_modules/`, `test/`, `tests/` or `sample/` unless nothing else is left. Read the header of each file (`Tested commit:` in a validation file, `Reviewed commit:` in `review.md`, the matching row of `ARCHIVED.md`). Keep a file when `git merge-base --is-ancestor <commit> HEAD` succeeds and `git merge-base --is-ancestor <commit> origin/<base>` fails.
3. **Settle one slice.**
   - One match is the slice. Announce its backlog, its name and the PR.
   - Two or more matches: ask which one with AskUserQuestion, and read no comment until the user answers. This includes one slice of one backlog with a folder in both places.
   - No match: say no slice was found for the PR, read no comment and stop.
4. **Reduced slice.** When the slice folder holds `ARCHIVED.md` and no `tasks.md`, archive has reduced it to its record (`ARCHIVED.md` and `source.json`, beside any file of the user's own). Restore the working files before you read a comment or `review-comments.md`, because a reduced slice has no stories to measure a comment against. A restore also moves a slice in `slices/archived/<slice>/` back to `slices/<slice>/`. Say so.
   - Look for `remove-working-files.mjs` in `~/.claude/skills/jois-story-plan/` and in this project's `.claude/skills/jois-story-plan/`. Search that script with Grep for `jois-slice-backups`. When the script or the word is missing, the installed copy is an older one that deletes without a backup: do not run it, say the plan skill is out of date, name `Install-Toolkit.ps1`, write nothing and stop.
   - Run `node <that folder>/remove-working-files.mjs <backlog> <slice> --restore`.
   - When it prints `Nothing was restored:`, such as when there is no backup on this machine, say the working files are gone, show the line, write nothing and stop.
   - When it fails in any other way, show its error, write nothing and stop.
   - Otherwise say which files it restored, remember that this run restored the slice, and go on. A `kept:` line names a file that was already there and was left as it is.

## Reading the comments

1. **Login.** Run the "User" call and take the `login` of its answer (GitLab: the `username`). When the user call fails, treat every comment as a teammate's, say so, and go on.
2. **Comments.** Run the "Review comments" call, the "Review summaries" call (GitHub only) and the "Conversation comments" call for the PR. These calls only read from the host. Take from each comment its `id`, `user.login` (GitLab: `author.username`), `user.type`, `body`, `path` and `line` (GitLab: `position.new_path` and `position.new_line`), and the discussion `id` on GitLab. A reply inside a thread is context for the comment that opened the thread, not a comment of its own. On GitLab skip every note whose `system` is true: it is the host's own record, not a comment. On GitHub a review summary is a comment to sort when its `body` is not empty, and one with an empty body is skipped. Its id is recorded as `review-<id>`, it has no location, and its reply goes through the conversation comment call.
3. **Resolved threads.** Run the "Resolved threads" call. Skip every thread the host marks resolved, with every comment in it (on GitHub, match a thread's `databaseId` to the comment `id`; on GitLab, skip a note whose `resolved` is true).
4. **Own or teammate.** A comment is the user's own when its author equals the login, and a teammate's otherwise, a bot included.
5. **Rerun.** When `review-comments.md` exists, read it, and before anything else set the status its rules release (see Story change and new scope): a story-change entry whose superseding story is in `UC-<slice>.md` becomes `fixed`. A declined entry becomes `replied` later, once its declining reply is posted (see Declining an entry). A comment id the file holds, in an entry or on its `Answered:` line, is not sorted or answered again (see The file).
6. **Nothing to sort.** When no unresolved comment is left that the file does not hold, add no entry, say so, do what Removing the restored files says and stop. Step 5 has already released the statuses.

## Sorting

Read `UC-<slice>.md` (the stories and their acceptance criteria), `validation.md` when it exists, the PR body's "Out of scope" list, `CLAUDE.md`, the project's rules and the wiki pages the code touches. Then sort each unresolved comment into exactly one of four classes.

| Class | The comment says | Evidence it must show |
| --- | --- | --- |
| bug | the code breaks an acceptance criterion of a frozen story | the acceptance criterion id and its verdict in `validation.md` (a `met` verdict is still cited: it says the check missed the case) |
| quality | the code breaks a project rule | the `CLAUDE.md` section, rule or wiki line the code breaks |
| story change | the story itself is wrong | the story and the criterion the comment says is wrong |
| new scope | the request is outside the stories | the PR body's "Out of scope" list and the stories' text, which do not cover the request |

Never write an entry without its evidence. When the evidence cannot be shown, the comment is not that class.

A comment that is only a question or praise is listed apart with a suggested answer. So is a comment that claims a defect the evidence does not show, such as a bug report on code that meets its criterion: its answer cites the evidence that the code is right. Neither gets an entry or one of the four classes.

When triage cannot tell a bug from new scope, it asks the user with AskUserQuestion. The question names the comment and the criterion in doubt, and triage writes no entry for it before the answer. Triage must never take the reading that makes the work larger as a default.

When a reviewer disagrees with a reply that cited evidence, the entry keeps the same class. The request moves to a story: triage offers a proposed story for it (see Story change and new scope), so the user decides the scope.

## The file

Write `slices/<slice>/review-comments.md` in the slice folder with `Write`. It starts with a header of the PR number, the slice and the user's login, then a line `Answered: <comment ids>`, then one bullet per sorted comment, fields separated by ` | `. Write ` / ` in place of any ` | ` inside the evidence or the quote, so the six fields hold:

```
- <comment id> | <own or teammate> | <bug, quality, story change or new scope> | <open, fixed, proposed or replied> | <evidence> | <file:line and a short quote>
```

The `Answered:` line lists every comment id a posted reply answered, the questions and praise included, which have no entry. A rerun skips these ids, so no comment is answered twice. The last field lets apply's brief name where the comment points without a host call. A conversation comment has no location, so the field is left empty.

The statuses:

- `open`: waits for a fix or a decision
- `fixed`: apply committed the fix, or the superseding story is now in `UC-<slice>.md`
- `proposed`: a story was written through `jois-story-propose`
- `replied`: the reply is posted and nothing else is owed

A rerun adds entries for new comment ids only (and adds the ids of its posted replies to `Answered:`) and never writes an entry again for a comment id it holds, so a status set by apply or an earlier run survives. The only change to an existing entry is its status field, by the rules of this command.

An entry sorted as bug or quality is written `open`, whoever wrote the comment, so that `/jois-code:apply` in fix mode takes it. Triage asks no question for the user's own comment. The reply to a teammate still waits for the confirmation word.

## Story change and new scope

For a story change, draft a superseding story whose Notes carry `Supersedes: <ID> <Title>`. For new scope, draft a new proposed story. Start `jois-story-propose` with the Skill tool and the draft, which keeps its own complete draft and single yes or no before it writes. Triage writes no story itself.

Afterwards set the entry to `proposed` when a story was written, and leave it `open` when the user declined.

A new scope does not hold up the PR: say it is work for a later slice. A story change makes the slice's plan wrong once the superseding story is accepted, so say the slice must be redrawn with `jois-story-plan`, and that `/jois-code:run` stops on the entry until then.

On a rerun, set a story-change entry to `fixed` when `UC-<slice>.md` lists the superseding story by Title, which releases the run. To drop a story change the user no longer wants, post a reply that declines it, and then set it to `replied`.

## Replies

Draft one reply per comment, citing its entry's evidence. That includes the comments listed apart as a question or praise, which get their suggested answer. For an entry that waits for a fix, the draft says a fix is coming and cites the evidence. For a story change or new scope, the draft says a story was proposed only when `jois-story-propose` wrote one in this run; otherwise it says the request is recorded for the story owner to decide.

1. Show every draft together, with the comment id and author it answers.
2. Name one confirmation word, a common word that differs from your previous prompt's, and say: "Reply with <word> to post these replies, or tell me what to change."
3. End the turn and call no tool.

The word typed in a message sent after that prompt posts exactly the listed replies and no other. "Yes" or "Looks good" is not the word: post nothing and name the word again. A later run names a new word, and an earlier word does not cover it. After a change request, show the drafts again with a new word.

After the word, for each reply in order:

- Write the body with `Write` to `.scratch/triage-reply.md`, overwriting it for each reply, never from a shell command and never inline. One file is reused, so no reply file piles up.
- Run the "Reply" call for the comment with `-F body=@<path>`, so the command text holds none of the reviewer's words.
- Stop at the first failure and say which replies were posted.

Never resolve a thread. After posting, add the id of each comment answered to the `Answered:` line, and set the entry to `replied` only when nothing else is owed. A bug or quality entry stays `open` until apply sets it `fixed`, unless the user declines it (see Declining an entry). A story-change entry that is `open` or `proposed` keeps its status until the superseding story is in `UC-<slice>.md`, unless the reply declined it.

## Declining an entry

On a rerun the user may say that the comment of a bug or quality entry is wrong. Draft a reply that declines it and cites the evidence that the code is right, and show it with the other drafts. After the word and the posted reply, set that entry to `replied`. `/jois-code:apply` and `/jois-code:run` treat `replied` as done and fix nothing for it.

## Removing the restored files

This applies only when this run restored a reduced slice. Do it once the run owes no more work: after the posted replies, when there is no reply to draft, when the user says to post none, or at the Nothing to sort stop.

- When an entry of `review-comments.md` is `open` or `proposed`, or a reply still waits for the confirmation word, keep the files and say the next archive removes them.
- Otherwise run `node <that folder>/remove-working-files.mjs <backlog> <slice>`, with no flag. It backs the files up first, so the entries of this round are kept in the backup. Say the slice is reduced to its record again.
- When the script fails, show its error and say the files it did not delete stay. Never delete them another way. Do not move the slice.
- After the files are removed, and only when the restore printed a `moved:` line, run `node <that folder>/move-archived-slices.mjs <backlog> <slice>`. Otherwise the slice was in `slices/<slice>/` before, and a move would leave an uncommitted change that this command never commits. A `moved:` line means the slice is back in `slices/archived/<slice>/`.
- When it prints `stays:` or an error, say why and that the next archive moves the slice.
- When the script is missing, say the plan skill is out of date, name `Install-Toolkit.ps1` and leave the slice where it is.
- Never move, rename or copy a slice folder another way.

## Next step

End with one line. When any entry is `open` as a bug or quality entry, name `/jois-code:run slice <backlog>/<slice>` as the next command, which fixes, validates, archives and refreshes the PR. When a story-change entry is `open` or `proposed`, name `jois-story-plan` for the slice first. Otherwise say nothing is left to run.
