# Design

## Context

See proposal.md for the motivation. The stages after plan are already separate commands, each with its own stops: `toolkit/commands/jois-code/apply.md`, `validate.md` and `archive.md`, and `toolkit/commands/jois-git/write-pr.md`. Each stage records its result in the slice folder (`tasks.md` ticks, `review.md`, `validation.md`, `ARCHIVED.md`), and the "Which command is next" table of `wiki/Story-To-Code.md` maps a folder's state to the next command. Three facts shape the approach:

- `apply`, `archive` and `write-pr` carry `disable-model-invocation: true`, and the Skill tool refuses such a command. Only `validate` and `review` are on the `MODEL_STARTABLE_COMMANDS` list of `toolkit/check_toolkit.py`.
- Apply and validate dispatch subagents (`task-applier`, `code-validator`, `test-runner`), and a subagent cannot dispatch more. Both also open `Design:` artboard links with the Artifact tool, which a headless `claude -p` session lacks.
- Archive deletes the working files in its step 8c, before any PR exists, and apply stops as soon as every task is ticked. Neither leaves room for a fix after validation or review.

The requirements are in the delta specs: `code-slice-run`, `code-archive`, `toolkit-skills`, `toolkit-coding-standards` and `plans-file-lifecycle`.

## Goals / Non-Goals

**Goals:**

- One user command takes a planned slice to the write-pr confirmation word.
- Every stage keeps its own checks and refusals; the run only removes the questions that have a safe default.
- A stopped run resumes by being run again, with nothing held only in the conversation.

**Non-Goals:**

- Running in the background, in the cloud or in a headless session.
- Sorting PR review comments, which is the `scope-aware-review` change.
- Restacking PRs or watching for merges, which is the `land-pr-stack` change; this change gives it the cleanup mode to call.
- Changing explore, design, plan or verify.

## Decisions

### The run is a command in the main session that chains stages with the Skill tool

`/jois-code:run` is a markdown command like the other stages. It starts each stage with the Skill tool and reads the slice folder before each one.

Three alternatives were weighed. A Workflow script would run agents, but agents cannot dispatch the stages' own subagents, and Workflow needs the user's explicit opt-in on every run. A `Stop` hook that types the next command would hide the loop in settings, outside the toolkit's tests. Headless `claude -p` sessions per stage lose the Artifact tool. The command keeps the loop readable and testable as text, like the stages it drives.

### The next stage comes from the folder, not from memory

Before each stage the run reads the folder again and applies the table's rules, rather than remembering where it was. A long run may be compacted, and a run may be stopped and started again, so the folder is the only state that survives both. The run therefore needs no state file of its own.

### Run mode is an argument word passed to the stage

The run starts apply and archive with the word `run` in their arguments (for example `slice habits/streaks run`). The stage reads it and switches only the questions its spec lists. An environment variable or a file flag was the alternative, but a file flag survives a crash and would silently put a later manual run into run mode. An argument lives only for that call. A user who types the word gets run mode on purpose, and every check still applies.

### Apply gets a fix mode instead of the run unticking tasks

A `not met` claim needs code changes, but apply stops when every task is ticked. The run could untick the tasks behind the failed claims, but apply is the only writer of `tasks.md`, and a task's tick also means "committed". Unticking it would make the folder say the code was never built. So apply gains a fix mode (argument word `fix`): it reads the `not met` claims of a current `validation.md` and dispatches them to `task-applier` as one fix group, each with its task and evidence. It then reviews the fix, runs the test task and commits under its existing conditions. `tasks.md` stays as it is, and the fix round goes into `decisions.md`.

The cap is two rounds per run, the same cap apply already uses for its review loop, for the same reason: each pass can find new edge cases, so the loop does not converge by itself.

### The decision log is a local working file in the slice folder

`decisions.md` sits next to `review.md` and `validation.md` and has the same lifecycle: `local` and `removed by archive`. Write-pr runs in the same checkout, so it can read the file, and keeping it out of git avoids a commit that only records process. Each entry is one bullet: stage, the question skipped, the choice, the reason. Appending is enough, because the run reads it only at the PR stage.

### Write-pr works out the scope list again

Plan shows the user a list of what the tasks leave out but never saves it. Write-pr rebuilds it from `UC-<slice>.md` by plan's own definition: the open questions, plus the non-functional and security rules no `Verify:` line names. The in-scope list is the stories and their AC ids. Saving the list at plan time would be more exact, but it would change plan, which is a human stage and outside this change. The definition is applied the same way, so the two lists match.

Both subsections go into the shared PR body sections, which `check_toolkit.py` keeps identical between `write-pr.md` and `update-pr.md`, so a refreshed PR keeps them.

### Archive keeps the working files; a cleanup mode removes them after merge

Archive's step 8c (the delete question) moves into a cleanup mode, `/jois-code:archive cleanup [<backlog>/<slice>]`. Archive's commit then holds the wiki pages, `ARCHIVED.md` and `source.json`, and no deletions.

Cleanup treats a slice as merged when `git cat-file -e origin/<default>:<path>/ARCHIVED.md` succeeds after `git fetch`. An ancestor check fails after a squash merge, because the merged commit is new. Asking the host with `gh` or `glab` would add host calls to a command that has none. A committed `ARCHIVED.md` reaches `main` only through the merged PR, so its presence there is the merge signal on both hosts.

The tracked deletions are committed on the branch cleanup runs on, as `chore(plans): reduce archived slice <backlog>/<slice>`. After a merge, the merged branch is finished, so the delete travels in the user's next PR. On `main` cleanup stops at the word, so nothing is committed to `main` without the user.

### Archive commits by itself on a feature branch in both modes

The exception covers archive whether the run or the user starts it, as apply's does. A user who ran archive by hand has already approved every diff, so a word on top adds nothing. The conditions: a named branch other than `main` or `master`, the docs check passed, only the archive's own paths staged, and no push. The commit rule names archive beside apply and leaves the conditions to the `code-archive` spec, as it already does for apply.

### Three stage commands become model-startable

`apply`, `archive` and `write-pr` lose the manual-only flag and join `MODEL_STARTABLE_COMMANDS`. The run itself keeps the flag, so Claude never starts a whole run on its own. Each description gains the words "start only when the user asks or from `/jois-code:run`".

## Risks / Trade-offs

- [Archive in run mode writes wiki text nobody approved before the PR] → The PR shows every wiki diff, and `decisions.md` lists each placement in the PR body. A contradiction with existing wiki text still stops for the user.
- [Three more command descriptions load into every session's context, and Claude could start apply on its own] → Each description says when to start it. Apply and archive still refuse an unready slice, and write-pr still needs the word.
- [The installed commit rule in `~/.claude` is older than the archive change until the user reinstalls, so archive may refuse to commit without the word] → The wiki's install page and the run's final report say to reinstall the rule together with the commands. Archive falls back to the word when the commit is refused, so nothing is lost.
- [A long run fills the context] → Each stage's subagents keep file dumps out of the main session, and the run rereads the folder after any compaction.
- [The fix mode may fix the code but not the claim, when the claim itself is wrong] → After two rounds the run stops with the claim and its evidence, so the user decides whether the story or the code is wrong.
- [Cleanup's merge signal fails when `.gitignore` ignores `ARCHIVED.md`] → Cleanup then says the merge cannot be detected and asks the user once whether the PR merged, rather than guessing.

## Migration Plan

Existing slices need nothing. A slice already reduced stays reduced. A slice archived under the old behaviour with its files kept is handled by cleanup like any other. The user reinstalls the changed commands, the new run command and the commit rule with `Install-Toolkit.ps1`. Rollback is the previous toolkit version: archive then deletes files as before, and a `decisions.md` left behind is ignored by the old commands.
