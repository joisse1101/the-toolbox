---
name: "JOIS: Apply"
description: "Start only when the user asks or from /jois-code:run. Apply a slice one group of tasks at a time: hand each group to task-applier, record its results in tasks.md, then commit it by itself without a confirmation word (on main, master or a detached HEAD it first creates a feature branch named after the slice; never a push), or stop with nothing committed in a doubtful case. The last group's code is reviewed with /jois-code:review and its findings fixed before the tests, which run once, as the task in the last group"
allowed-tools: Bash(git status:*), Bash(git diff:*), Bash(git add:*), Bash(git commit:*), Bash(git switch -c:*), Bash(git branch --show-current:*), Bash(git rev-parse:*), Bash(git merge-base:*), Bash(git ls-files:*), Bash(node *jois-story-plan*read-diagrams.mjs*), Skill, Read, Edit, Write(**/slices/*/review.md), Write(**/slices/*/decisions.md), Glob, Agent, Monitor, AskUserQuestion
metadata:
  version: "2.13.0"
  last_updated: "2027-01-01"
---

Apply a slice written by `jois-story-plan` by handing its tasks to the `task-applier` agent, one group at a time.

## Files this command writes

This command writes these files in the slice folder:

- `tasks.md` (the ticks)
- `review.md`
- `decisions.md` (run mode only: one bullet appended per question skipped)
- `review-comments.md` (fix mode only: the status of each fixed entry set to `fixed`; written by `/jois-code:triage`)

The lifecycle of each file is in [the file table](../../skills/jois-story-plan/references/plans-files.md).

## Modes

The argument can end with one mode word, `run` or `fix`. Drop it before reading the slice as the Finding the slice section says. With no mode word the command is the manual path, and every question below is asked.

- **Run mode** (`run`) is set by `/jois-code:run`, or by a user who types the word. It changes one question only: the earlier-edits question of step 5 (see there). Every other question and every stop stays as in the manual path.
- **Fix mode** (`fix`) is the one-round repair that the run starts after `/jois-code:validate` reports a `not met` claim, or when `review-comments.md` holds an open bug or quality entry. It follows the **Fix mode** section below instead of steps 5 to 11.

The mode lives only in the argument of this call. Never read it from a file.

`review.md` is a working file: `/jois-code:archive` copies it into `ARCHIVED.md` and then removes it, with the other working files, in the same run. This command never stages it and never reads it back except to replace it. `tasks.md` is staged with each group's commit only when `git ls-files` lists it (step 10).

## Finding the slice

Read the argument as one or two words: drop a leading `slice`, then split on `/` or a space. These forms are accepted: `slice <backlog>/<slice>`, `<backlog>/<slice>`, `<backlog> <slice>` (with or without the word `slice`), a slice name alone, a backlog name alone, and no argument. Never guess: when the argument does not name exactly one slice, ask the user with AskUserQuestion. Read nothing but the slice list and write nothing until the user answers.

Find the slices with Glob, narrowed by the words you have:

| Words | Glob | Result |
|---|---|---|
| backlog and slice | `**/<backlog>/slices/**/<slice>/tasks.md` | one match is the slice; none: say the slice was not found and ask |
| one word | `**/<word>/slices/**/tasks.md` and `**/slices/**/<word>/tasks.md` | a backlog match: list its slices and ask; one slice match: say which backlog it is in and use it; several slice matches: ask which backlog; both kinds of match: ask; none: say nothing matched and ask |
| none | `**/slices/**/tasks.md` | list the slices and ask |

`**` also matches no folder, so each pattern finds a slice in `slices/<slice>/` and in `slices/archived/<slice>/`. The slice name is the folder that directly holds the file, never `archived`.

Drop first every match whose path holds `.trees/`, `.scratch/`, `node_modules/`, `test/`, `tests/` or `sample/`. Use them only when nothing else is left, and then list their paths and ask which one.

When the search finds nothing and the argument named a backlog, run `read-diagrams.mjs <backlog>` from the `jois-story-plan` skill folder and take the slices from its output: one `<slice> | <scope> | ...` line per slice, with a `tasks: <done> of <total> done` line under it. When no backlog was named and the search finds nothing, say no slices were found in the project, say the scripts look only in the `.plans` folder of the current folder, and ask the user to type `<backlog>/<slice>`.

Slices this command lists: at least one unticked task (`- [ ]`).

A slice outside that list can still be typed in the free-text answer. The list is not a gate: the later steps decide whether the command can run.

AskUserQuestion shows at most four options plus free text. When more than four slices qualify, print them all as plain text first, ordered by backlog name and then slice name, and offer the first three by name plus the free-text answer.

When the same slice of one backlog matches in more than one place, such as in both `slices/<slice>/` and `slices/archived/<slice>/`, list the paths and ask which one. Write nothing until the user answers.

Once the slice is settled, announce its backlog and name. Print no command line during the run, and never print this command's own line. Print the next stage's line once, as the last line of the final reply of a finished run, and never in a later reply.

## Rules

- You orchestrate. You never implement a task.
- Do not make a task's code changes yourself.
- You are the only writer of `tasks.md`.

## Steps

A slice is the folder `<backlog>/slices/<slice>/` of the data folder the plan skill reads, or `<backlog>/slices/archived/<slice>/` once archive has moved it. It holds `tasks.md` and `UC-<slice>.md`. "The change" in the steps below means the slice.

1. **Pick the slice.**
   - Follow the Finding the slice section, and never guess.
   - Announce the slice `<slice>` of the backlog `<backlog>`.
   - Work on that slice only.
2. **Read its files.**
   - Use the `tasks.md` that step 1 settled.
   - Read `tasks.md` and `UC-<slice>.md` from that folder.
   - If the folder or `tasks.md` does not exist, say what is missing, point to `jois-story-plan` and stop.
   - If `tasks.md` has no task line, say the slice has no tasks, point to `jois-story-plan` and stop. Do not say the slice is built.
   - A group is one `## <flow>` section of `tasks.md`.
   - A task is a checkbox line `- [ ] T-<slice>-<name> <title>` with its `Satisfies:` and `Verify:` lines.
   - If no group has an unticked task, skip step 3 and step 4, say the slice is built, name the next stage as step 11 does (validate or archive, one line only, with the real names), name `jois-story-plan` for the next slice and stop.
3. **Check the slice is current.**
   - Look for `read-diagrams.mjs` in `~/.claude/skills/jois-story-plan/` and in this project's `.claude/skills/jois-story-plan/`.
   - If it is in neither, say the plan skill is not installed, name `Install-Toolkit.ps1` and stop.
   - Run `node <that folder>/read-diagrams.mjs <backlog> --slice <slice>` and read the whole output.
   - Never re-implement the comparison yourself, and never redraw the slice.
   - The script repairs a shifted story ID in the slice's `source.json`. That write stays inside the slice folder.
   - If the output says `STALE`, or has a `changed:`, `missing:`, `new:`, `ambiguous:` or `format:` line, or the command fails: dispatch nothing. Name each story by its Title, say the slice must be redrawn with `jois-story-plan`, and stop. For a `format:` line there is no story to name: say the slice has no `## Data model` section because it predates it, and must be redrawn with `jois-story-plan`.
   - A `healed:` line alone does not make the slice stale. Mention it and go on.
   - Keep the text of `UC-<slice>.md` in mind for the briefs.

4. **Check the agent.**
   - Look for `task-applier.md` in `~/.claude/agents/` and in this project's `.claude/agents/`.
   - If it is in neither, say so, name `Install-Toolkit.ps1` (`-Agent task-applier.md`) and stop.
   - An install that has only the old `opsx-task-applier.md` does not count: treat the agent as not installed and say so.
   - Do not copy the agent yourself.
   - Also look for `test-runner.md` in the same two folders.
   - If it is in neither, say so and name `Install-Toolkit.ps1` (`-Agent test-runner.md`). An install that has only the old `opsx-test-runner.md` does not count.
   - Do not stop for this yet. Remember it. Before the dispatch of the last group, say it again and stop, because that group's test task needs the runner. Earlier groups are not held up.
5. **Find the groups.**
   - A group is one `##` section of `tasks.md`.
   - Take the groups in file order.
   - Skip a section with no pending task.
   - In a partly ticked section, send the agent only the pending tasks.
   - A re-run then resumes where the last one stopped.
   - **Left-over edits from an interrupted run.** Before the first dispatch of this run, run `git status` and `git diff --stat`, ignoring the slice's own folder as step 10 does.
     - A clean tree needs nothing.
     - Otherwise an earlier run was most likely stopped inside a group, after its agent edited files and before the commit. Name the changed files, the first pending group, and the pending tasks the edits most likely belong to.
     - **Manual path:** ask once, with `AskUserQuestion`: keep the edits as the starting point (recommended), or stop so the user can set them aside. Dispatch nothing before the answer.
     - **Run mode:** do not ask. Keep the edits as the starting point, then append one bullet to `decisions.md` in the slice folder: `- apply: earlier edits found | keep or stop | keep | a stopped run left <the changed files> for group <the group>`. Create the file when it does not exist, and write with `Write` after reading the old text, so earlier bullets stay. Every other stop of this step stays.
     - On keep, tell the agent in the group's brief which files already hold a draft of its pending tasks, to read them first, then verify and finish them. Step 10 then counts those files as the group's.
     - On stop, end the command with nothing dispatched.
   - Take the last group in two parts. Part one is every task except its test task. It goes through steps 6 to 10, commit included, as a group of its own. Then step 10a (the review) runs. Part two is the test task, run as step 7 says. A fix the tests need is committed by step 10 as its own commit.
   - A group that has no test task, or a change whose last group is only the test task, skips part one. Step 10a still runs once before the test task, on whatever the branch holds.
6. **Announce the group.**
   - Do this before the dispatch.
   - Say the group and its tasks.
   - Say the files you expect the agent to touch.
   - Say a rough time estimate, labeled as an estimate.
   - Say that there is no live timer.
   - Say how to open the agent's transcript: its row in the agent panel then Enter, or `/tasks`.
   - Say its turn limit (`maxTurns` in the agent file).
7. **Dispatch the group.**
   - Use the Agent tool with `task-applier`, in the background, so step 8 can start the watch.
   - Note the agent id the call returns.
   - Start the watch (step 8) before you wait for the report.
   - Do nothing else until the report arrives.
   - The prompt carries `<backlog>/<slice>` as the name, the verbatim text of each pending task of the group with its `Satisfies:` and `Verify:` lines, and the path of `UC-<slice>.md`, to read first. The agent takes what each task satisfies and how to verify it from this brief, so the brief must carry all three.
   - A task's `Design` line is copied into the brief with the task's other lines. Never drop, shorten or paraphrase it: the agent looks at each screen it names, in its saved copy when there is one, before it writes that screen's code. The line holds a canvas name (`<canvas name>#artboard-<stem>`), and the link lives only on this machine. Read the `canvases:` section of the `read-diagrams.mjs --slice` output from step 3 and replace each `<canvas name>#artboard-` of an old claude.ai canvas or link with `<link>#artboard-`, keeping the stem and the order. A canvas that the section gives as a FigCraft file keeps its name: never put the file path in the brief. An old line that already holds a full link is copied as it is.
   - Read the `copies:` section of the same output with the `canvases:` section. For each stem it holds `<stem> -> <absolute path>` or `<stem> -> no copy`. When two canvases hold the same stem, each of its lines starts with `<canvas>#artboard-<stem>` instead, so match the canvas too. For each artboard of a `Design` line that has a path, add that path beside the unchanged `Design` line in the brief, so the agent reads the copy and not the live canvas. A packed screen's path is `designs/<canvas>/<stem>.html` (from FigCraft, with its picture and structure beside it) or `<stem>.dc.html` (from a canvas export). Give that path alone, because the agent reads the record `pack.json` and the other files beside it itself. An artboard with `no copy` keeps its link only, or its canvas name when the canvas is a FigCraft file. A slice with no `copies:` section gets no paths.
   - A canvas name that the `canvases:` section marks `unresolved on this machine` is never guessed and never dropped. Pass the line on with the name as it is and add the words "unresolved on this machine" beside it, so the agent can stop with the reason.
   - Never paraphrase a task.
   - The prompt says the agent must not edit `tasks.md`.
   - The prompt says the agent must report as its own instructions say.
   - **The test task.** The last group ends with a task that runs the project's tests. Do not send it to `task-applier`, which cannot start another agent. Send the group's other tasks first, run the review (step 10a) when they are committed, then run the test task yourself, only when the review has no failure left:
     - Dispatch `test-runner` in the background. The prompt carries the files all groups so far changed, taken from the reports.
     - Start the watch (step 8) and wait for the report.
     - Judge the report by exit codes only, never by its wording. The tests passed only when every reported command shows exit code 0. The runner's exact line `exit code 0 (the tool showed no error)` counts as exit code 0.
     - Wording such as "passed" or a counts line never counts. A missing exit code or a non-zero exit code is not passed.
     - If no test command was found, or a suite could not run (such as missing dependencies), stop and show the reason. The fix loop cannot repair that.
     - If a command failed, or an exit code is missing, run the fix loop of step 9 with the failing command and its exact output.
     - On a pass, tick the task and copy a `result:` line built from the commands and exit codes the runner reported, on its own indented line after the task's `Verify:` line.
8. **Watch the agent.**
   - This covers every `task-applier` dispatch (step 7 and the fix rounds of step 9) and every `test-runner` dispatch (the test task of step 7).
   - Right after each dispatch, start a watch with the `Monitor` tool on that agent's transcript file, `subagents/agent-<id>.jsonl`.
   - Find the file with Glob: `**/subagents/agent-<id>.jsonl` under `~/.claude/projects/`.
   - The watch is a read-only loop that only reads the file's modified time and prints one line when it has not changed for 180 seconds. Use this, with `<file>` set to the path found:
     ```
     f="<file>"; while [ -f "$f" ]; do now=$(date +%s); m=$(stat -c %Y "$f"); if [ $((now - m)) -ge 180 ]; then echo "QUIET 180s: $f"; break; fi; sleep 15; done
     ```
   - The loop never writes anything and never edits a permission rule.
   - If the id or the file cannot be found, say the watch did not start and carry on. The dispatch never depends on the watch.
   - If the watch command itself raises a permission prompt, say so and carry on.
   - When the loop prints its line, you write the alert in your own reply. The loop does not.
   - Say that the agent looks stalled and is probably waiting for an approval.
   - Say that 3 minutes passed with no change in its transcript.
   - Show its last tool call. Read the end of the transcript file to find it.
   - Say that a long command, such as a test run or a build, looks the same, so the last tool call tells which it is.
   - Say where to open the transcript: its row in the agent panel then Enter, or `/tasks`. Approve the prompt there.
   - Do not report that all is well while the file is unchanged.
   - Do not edit any settings or permission rule.
   - When the report arrives, stop the watch.
9. **Record the outcome.**
   - Say in one line whether the group is done, failed or blocked.
   - For each task whose report carries a `result:` clause, copy that clause verbatim on its own indented line directly after the task's `Verify:` line, so the slice's task format stays valid.
   - Tick the box of that task.
   - Tick nothing else. A task the report calls failed gets no tick, even when it carries a clause. Copy its clause under it anyway, unticked.
   - If the report ends in `blocked: <question>`:
     - Record the tasks that have a clause.
     - Ask the user the question.
     - Dispatch the rest of the group again with the answer added to the prompt.
   - If a task failed, or the test task's run shows a failing test command, run the **fix loop**:
     - Record the tasks that have a clause.
     - A failure is a task the report calls failed, a test command with a non-zero exit code, or a failure the report does not explain.
     - Do not ask the user whether to go on.
     - Each round is a fresh `task-applier` dispatch, in the background, with the watch of step 8.
     - The brief carries the change name, the failing command, its exact output, the files the group touched and the instruction to find the cause and fix it within the group's tasks.
     - The brief says the failure is the task, and that the agent must report as its own instructions say, with the `Failures` part.
     - After each round for a failing test command, dispatch `test-runner` again and judge it by exit codes as in step 7.
     - After each round, check the `Failures` part. A failure is **explained** only when it gives the command, the exact output line, the cause and whether it is fixed.
     - A failure called "not caused by this group" counts as explained only when the report gives evidence, such as the same failure on `main`. Without evidence it is unexplained.
     - Ask the user only in these three cases, say which one applies and show the failure:
       - The report ends in `blocked: <question>`. Ask the question.
       - A second round ends with a failure still unexplained.
       - A failure has the same command and the same output line as before a round meant to fix it. Ask without a further round.
     - Never take the next group while a failure of the current group is unexplained.
     - A group whose tasks are all done and whose failures are all explained goes on to step 10.
   - If the agent reached its turn limit:
     - Record the finished tasks.
     - Dispatch the rest of the group.
     - Ask the user instead if the report shows a problem.
10. **Commit the group.**
   - Do this when all of the group's tasks are done.
   - The purpose is to commit a checked group by itself, and to stop when something is doubtful.
   - The agents commit nothing. Only you commit, as the "Commit without asking" and "Branch" sections of the `jois-git-commit-hygiene` rule say.
   - **A stop with nothing committed** is the one way to handle every doubtful case.
     - Commit nothing and stage nothing.
     - Say which condition failed, and what the user can do about it (for example move the foreign change).
     - Name no confirmation word and do not ask for one.
     - End the command. Work already done stays in the tree and in `tasks.md`, and a rerun resumes from the pending tasks.
   - Below, "stop" means this stop.
   - Read the branch with `git branch --show-current`.
     - An empty result (detached HEAD), `main`, `master` or a failed command counts as protected. Do not stop: create a feature branch first, as the rule's "Branch" section says.
     - Create it with `git switch -c feat/<slice>`, named after the slice. When that name exists, add a number (`feat/<slice>-2`) and never switch to the existing branch. Print the branch name when you create it, then go on and commit there.
     - Never commit on `main` or `master`.
   - Run no test here. Tests run only through the test task in the last group of `tasks.md` (step 7). The behavioural check of step 10a runs the project's own checks in a throwaway copy; it is not the test task.
   - Run `git status` and `git diff --stat`.
     - Run `git ls-files <the slice's tasks.md>`. When it lists the file, `tasks.md` is tracked: stage it by explicit path with each group's commit, so the ticks travel with the code. When it lists nothing, never stage it. Never stage `review.md` or any other file under `<backlog>/slices/`.
     - The slice's folder is both `<backlog>/slices/<slice>/` and `<backlog>/slices/archived/<slice>/`. A restore moves the slice between them, and git shows the move as uncommitted: these changes are the slice's own, not unrelated work. Never stage the move.
     - Ignore the slice's folder, in both places, in the checks below, apart from the tracked `tasks.md` of this step. Read the index before any `git add`, and leave what was staged as it is. If a file under that folder is already staged, stop and name it.
     - A tracked file outside the group's reported files and outside that folder changed: stop and name the file.
     - Something unrelated outside that folder already staged or edited: stop and name it.
   - **Split the group** when it is more than one concern (over about 200 lines or 5 files, or more than one layer).
     - Cut it by the one-concern list of the `jois-git-commit-hygiene` rule.
       - A deletion, a rename or move, a regenerated asset, a lockfile and a format-only change are each their own concern.
       - Tests and docs go with the change they describe. A config change goes with the task that needs it.
     - Cut the hand-written changes by task, using the files each task's report lists.
       - Tasks that share a file, or a change and its tests, merge into one concern.
     - A single task over the size limit has no cut: treat it as one concern and commit it as one.
     - If one changed file holds two concerns: stop with nothing committed and name the file. `git add -p` does not work here.
   - Stage each concern in turn, in the order of the group's tasks. This holds for a group of one concern too.
     - Put the tracked `tasks.md` in the last concern of the group's commits, so one split group still ends with the ticks.
     - Stage with `git add <explicit paths>`, and commit with `git commit -- <the same paths>` so nothing else staged is swept in.
     - Commit with its own `type(scope): subject` message: lowercase, imperative, no trailing period.
     - Take the type from what the concern does (feat, fix, docs, test and so on, as the rule lists).
     - Build each message from the group's heading and that concern's tasks.
     - Print the short hash and the message after each commit.
     - A group of one concern is one commit.
     - Never use `git add .`, `git add -A`, `git commit -a`, `--amend` or `--no-verify`.
     - Never run `git push`, on any branch. It is not in `allowed-tools` on purpose.
   - If a pre-commit hook rejects a commit, stop and report it. Do not retry.
   - If `git commit` fails for another reason, stop and report the error.
   - If a later commit of the split fails, stop and report which commits were made and which were not.
     - Leave the remaining files unstaged. Do not retry and do not use `--no-verify`.
   - After the last commit, take the next group.
10a. **Review before the tests.**
   - Do this once, when every task of the change except the test task is done and committed, and before the test task. A stop in step 10 ends the command first, so the review never runs on uncommitted work.
   - Check that `jois-code/review.md` is installed in `~/.claude/commands/` or this project's `.claude/commands/`. If not, say the review was not run and why, name `Install-Toolkit.ps1` (`-Command jois-code`), never count the review as passed, and go on to the test task.
   - Start the review with the Skill tool on `jois-code:review`. The argument is `slice <backlog>/<slice>`. Pass no effort level, no `--comment` and never `--fix`. Answer none of the questions the review or validate puts to the user.
   - If the Skill tool refuses to start it, print the line `/jois-code:review slice <backlog>/<slice>` for the user, say the review was not run, and go on to the test task.
   - Read the report as two parts and merge nothing into one status.
     - Every finding of part 1 (static) is a **failure**, except one the report marks as an optional cleanup (reuse, simplification, efficiency) or as uncertain. List those in the final summary and do not fix them.
     - Every `not met` verdict of part 2 (behavioural) is a failure. A `could not test` verdict is listed and not fixed.
   - With no failure, say so in one line and take the test task.
   - With a failure, run the **fix loop** of step 9, with these changes:
     - The brief carries the slice name, the finding or verdict in the review's own words, the file and line it names, and the files the change touched.
     - Fix every failure of the round in one dispatch when they touch the same files, else one dispatch per concern.
     - After each round, commit the fix with step 10's rules, as its own commit, usually `fix(<scope>): <subject>`. A fix that changes no file is not committed.
     - Then run the review again. Stop the loop and ask the user in the cases step 9 names, and also when a finding comes back unchanged after a round meant to fix it.
     - **Stop after two fix rounds.** A static review finds new edge cases on every pass, some in the last fix, so the loop does not converge by itself. After the second round's review, list every failure still open and ask once, with `AskUserQuestion`: fix the ones you name in one last round and then take the test task, or take the test task now and record the rest. Recommend fixing a `not met` verdict, a crash, and a regression from an earlier fix round, and recording the rest.
     - Each failure the user chose not to fix is **explained**: list it under "Known, not fixed" in the final summary, with the user's choice as the reason.
   - Never start the test task while a failure of the review is unfixed or unexplained.
   - Do not edit the code yourself, and do not edit `tasks.md` for the review.
   - **Record the review.** When the review step ends, before the test task, write `review.md` into the slice folder with the `Write` tool, replacing an earlier one. `/jois-code:archive` reads it, so it does not ask whether a review was run and nobody runs the review a second time.
     - A header of four lines: `Review:` (`run` or `not run`, with the reason when not run), `Date:`, `Reviewed commit:` (`git rev-parse HEAD` after the last fix commit) and `Fix rounds:` (a number).
     - Then the parts: `Static check:` and `Behavioural check:`, each `run` or `not run`, with the reason when not run.
     - Then a `## Known, not fixed` list, one line per failure the user chose not to fix, with the user's choice as the reason, and a `## Not fixed by design` list of the optional cleanups and `could not test` verdicts. Write `none` under a list with nothing in it.
     - `review.md` is a working file that archive copies and removes. Never stage it.

11. **Take the next group.**
    - Repeat from step 6 until no group has a pending task.
    - The review of step 10a runs once before the test task, and the test task in the last group runs as step 7 says. Its failures run the fix loop of step 9, and the loop asks the user if a failure stays unexplained.
    - Then read the slice's `tasks.md` again. If no group has an unticked task, say the slice is built and name the next stage, and stop. Print only the one line of the next stage, with the real names, as the last line of this final reply, and not this command's own line. The next stage is `/jois-code:archive slice <backlog>/<slice>` when the slice's `validation.md` says `Validated: yes` with a `Tested commit:` that is current (see Current commit), and `/jois-code:validate slice <backlog>/<slice>` first otherwise (a fix commit after the review makes the earlier validation out of date). Name `jois-story-plan` only for the next slice, after archive. Never suggest `/opsx:archive`.
    - **Run mode:** do not print the next stage's line and do not stop the session. End with one line, `apply done: back to /jois-code:run`, so the run rereads the folder and starts the next stage in the same turn.

## Current commit

A record's commit is current when it equals `git rev-parse HEAD`, or when `git merge-base --is-ancestor <commit> HEAD` succeeds and `git diff --name-only <commit> HEAD` lists only paths under `wiki/`, the root `CLAUDE.md`, this slice's own `ARCHIVED.md`, `source.json` or `tasks.md`, or deletions of the slice's own working files and `designs/` copies, as `git diff --name-only --diff-filter=D <commit> HEAD` lists them; the slice's own files are those in `slices/<slice>/` and in `slices/archived/<slice>/`, and a file that only moved between the two counts too, such as the user's own `notes.md`. A `CLAUDE.md` in a subfolder counts as a change. An edit to a `designs/` copy or to a working file other than `tasks.md` counts as a change.

## Fix mode

Fix mode repairs the claims that `validation.md` reports as `not met` and the open bug and quality entries of `review-comments.md`, in one round. It never ticks, unticks or edits a task line, and it never edits `tasks.md`: the ticks mean "built and committed", and a fix does not change that.

1. Pick the slice and read its files as steps 1 and 2 say, except that fix mode skips the stop of step 2 that fires when every task is ticked, because every task is always ticked here. Then run the staleness check of step 3 and the agent checks of step 4.
2. **Read the two inputs.** Fix mode takes the `not met` claims of a current `validation.md` and the open bug and quality entries of `review-comments.md`.
   - Read `review-comments.md` from the slice folder when it exists. An entry is a bullet `- <comment id> | <own or teammate> | <class> | <status> | <evidence> | <file:line and a short quote>`. Take the entries whose class is `bug` or `quality` and whose status is `open`, whoever wrote the comment, whatever the state of `validation.md`. Entries of class `story change` or `new scope` are never fixed here: dispatch nothing for them and say in one line that they are ignored and why (they go through a story, not a fix).
   - Read `validation.md` from the slice folder. When it is missing and no entry is open, dispatch nothing, say to run `/jois-code:validate slice <backlog>/<slice>` first and stop. When it is missing and an entry is open, take no claims and go on with the entries.
   - Check its `Tested commit:` as the Current commit section says. When it is not current and no entry is open, dispatch nothing, say the validation is out of date, say to validate first and stop. When it is not current and an entry is open, say the validation is out of date, leave its claims out and go on with the entries.
   - When `validation.md` is current, take the rows whose verdict is `not met`. A `could not test` row is not a claim to fix.
   - When there is no claim and no open entry, dispatch nothing, say "nothing to fix" and stop.
3. **Dispatch one fix group** to `task-applier` as step 7 says, announced as step 6 says. The brief carries the slice name, the path of `UC-<slice>.md`, and for each `not met` claim its claim ID, its source task (the verbatim task text with its `Satisfies:` and `Verify:` lines, found by the task ID in the claim's source) and its evidence from `validation.md`. A claim whose source is a story criterion names the story, and the brief carries that criterion. The brief also carries each open entry with its comment id, its comment (the quote), its evidence and its location (the file and line). The brief says the claim or entry is the task, that the agent must not edit `tasks.md` or `review-comments.md`, and that it must report as its own instructions say. Watch the agent as step 8 says.
4. **Record the outcome** as step 9 says, with these changes. The fix loop of step 9 applies. Copy no `result:` clause and tick nothing in `tasks.md`.
5. **Commit the fix** by step 10's conditions: the branch step 10 reads or creates, nothing foreign staged or edited, and the same stops with nothing committed. Stage by explicit path and never stage `tasks.md`, `review-comments.md` or anything else under the slice folder, in `slices/<slice>/` or in `slices/archived/<slice>/`, so the move a restore made stays unstaged. Use one message `fix(<scope>): <subject>`, built from the claims and entries fixed. A fix that changes no file is not committed. The commit comes before the review, so the review tests the code with the fix. After the commit, set each entry the fix covered to `fixed` with `Edit`, changing only the status field of that bullet. A fix that changed no file marks nothing.
6. **Review once** as step 10a says, on the new commit, with the same fix rounds. `review.md` then records the fix commit as its `Reviewed commit:`, so archive finds it current. Then run the test task once as step 7 says. The test task is the last task of `tasks.md`: dispatch `test-runner` for it, judge it by exit codes only, and leave its line unticked and unedited.
7. End with one line: run `/jois-code:validate slice <backlog>/<slice>` again, because the fix commit makes the earlier validation out of date. In run mode, `/jois-code:run` decides what comes next.

## Resuming

- State lives in the slice's `tasks.md` alone.
- If the session is compacted or ends, run `/jois-code:apply slice <backlog>/<slice>` again.
- It resumes from the pending tasks.
