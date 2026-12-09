# Proposal

## Why

The story-to-code flow has three stages that need a human (explore, design and plan) and one human gate at the end (the PR review). Everything in between is safe, but the user still has to type each next command (apply, validate, archive, write-pr) and answer archive's approvals one by one. The slice folder already records where the work stands, so one command can drive the stages in a loop and stop only where a human is really needed.

## What Changes

### The run command

A new command, `/jois-code:run slice <backlog>/<slice>`, reads the slice folder and picks the next stage the way the "Which command is next" table of `wiki/Story-To-Code.md` does. It runs that stage with the Skill tool and loops through apply, validate and archive, then runs write-pr up to its confirmation word.

When validate reports `not met` claims, the run starts apply in a new fix mode for at most two fix rounds and then validates again. The fix mode is needed because apply today stops as soon as every task is ticked, so it has no way to act on a failed claim. It stops and reports on `could not test` claims, on a stale slice, and on any failure it cannot fix.

The run must stay in the interactive session, because apply and validate open `Design:` artboard links with the Artifact tool, which a headless session lacks. It must also be the main session, because the stages start their own subagents and a subagent cannot start more.

### The decision log

The run keeps a decision log of each choice it made where a stage used to ask the user, such as an archive page placement or keeping earlier edits after a crash. `write-pr` puts the log in the PR body, so the PR review sees every choice nobody approved. Next to it goes a scope list read from `UC-<slice>.md`: the stories and their acceptance criteria as in scope, and the open questions and uncovered rules as out of scope. Plan shows the user that out-of-scope list but does not save it, so write-pr works it out again by plan's own definition.

### Archive

Archive gets a run mode that asks for no map approval and no approval of each diff, and records every decision in the log instead. Run by hand, archive still asks as it does today.

Archive no longer deletes the working files (`tasks.md`, `review.md`, `validation.md`, `validation.partial.md` and the slice specification) before the PR. They stay until the PR merges, so that a fix after review can still run apply and validate. A new cleanup mode of archive reduces the slice after the merge, and in this change the user starts it by hand. It treats a slice as merged when `origin/main` holds the slice's `ARCHIVED.md`, which still works after a squash merge, and commits the deletions on the branch it runs on.

### Write-pr and the commit rule

**BREAKING**: `/jois-git:write-pr`, `/jois-code:apply` and `/jois-code:archive` lose `disable-model-invocation: true` (the flag that makes a command manual-only), so that the run command can start them with the Skill tool, which refuses a command that carries it. They join `validate` and `review` on the toolkit check's list of commands Claude may start. Write-pr's own rule stays: nothing is pushed or opened before the user types the confirmation word. The run command itself stays manual-only.

The commit rule (`jois-git-commit-hygiene`) adds archive's wiki commit to the apply-flow exception. Archive may then commit its wiki pages and `ARCHIVED.md` without a confirmation word, but only on a branch other than `main` or `master`, only when the docs check passes, and never with a push. The same exception covers the delete commit of the cleanup mode.

### Apply

Apply gets a run mode, which keeps earlier edits after a stopped run instead of asking and records that in the log. It also gets the fix mode described above.

## Capabilities

### New Capabilities
- `code-slice-run`: the run command, its loop over the stages, its fix rounds, where it stops, and the decision log it hands to write-pr.

### Modified Capabilities
- `code-archive`: a run mode without approvals, working files kept until the PR merges, a cleanup mode after the merge, and a commit under the new exception.
- `toolkit-skills`: `write-pr`, `apply` and `archive` are no longer manual-only, its PR body gains the decision log and the scope lists, and apply gains a run mode and a fix mode.
- `toolkit-coding-standards`: the commit rule's apply-flow exception also covers archive's commits.
- `plans-file-lifecycle`: the file table lists `decisions.md` and says the working files live until the PR merges.

## Impact

The change adds `toolkit/commands/jois-code/run.md`. It changes these files:

- `toolkit/commands/jois-code/archive.md`
- `toolkit/commands/jois-code/apply.md`
- `toolkit/commands/jois-git/write-pr.md` and `update-pr.md` (the shared PR body sections)
- `toolkit/rules/jois-git-commit-hygiene.md`
- `toolkit/check_toolkit.py` (its list of commands Claude may start)
- `toolkit/skills/jois-story-plan/references/plans-files.md`
- `toolkit/skills/jois-story-plan/remove-working-files.mjs` (adds `decisions.md` to the files it removes)
- the text tests `toolkit/tests/test_archive_command.py`, `test_pr_commands.py` and `test_commit_rule.py`

The docs change in `wiki/Story-To-Code.md` (stage overview and next-command table), `wiki/toolkit/Command-Details.md` and the Rules page.

The installed copy of the commit rule in `~/.claude` changes only when the user reinstalls, and this change does not write there. A live test runs in the sample mock repo (`toolkit/sample/story-to-code/`) and costs model tokens. Two later changes build on this one: `land-pr-stack` calls the cleanup mode after a merge, and `scope-aware-review` relies on the working files surviving until merge.
