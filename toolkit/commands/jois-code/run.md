---
name: "JOIS: Run"
description: "Take one planned slice from build to an open-ready PR: start apply, validate, archive and write-pr (or update-pr when review comments exist) in turn, fix failed claims and open review comments for at most two rounds together, and stop where a person is needed, ending at the confirmation word of write-pr or update-pr. Never pushes, opens a PR or merges"
disable-model-invocation: true
allowed-tools: Skill, Read, Glob, Write(**/slices/*/decisions.md), Edit(**/slices/*/decisions.md), Bash(git status:*), Bash(git rev-parse:*), Bash(git branch --show-current:*), Bash(node *jois-story-plan*read-diagrams.mjs*), AskUserQuestion
metadata:
  version: "1.2.0"
  last_updated: "2026-12-14"
---

Run the stages after plan for one slice written by `jois-story-plan`, so the user types one command instead of one per stage.

## Files this command writes

This command writes one file in the slice folder: `decisions.md`, one bullet appended per choice made where a stage would have asked the user. It is created only when there is a first bullet. It only reads `review-comments.md`, which `/jois-code:triage` writes and apply's fix mode marks. The stages it starts write the other files. Archive's cleanup mode removes `decisions.md` and `review-comments.md` with the other working files after the PR merges. The lifecycle of each file is in [the file table](../../skills/jois-story-plan/references/plans-files.md).

## Rules

- You drive the stages. You never implement a task, write a wiki page or commit.
- Start every stage with the Skill tool in this session. Never hand a stage to a subagent, because the stages start subagents of their own.
- Never run `git push`, open a PR or merge one. Pushing and opening or refreshing the PR happen only inside write-pr or update-pr, after the user types that command's confirmation word. The run makes no host call itself.
- Answer a question yourself only for the defaults the stages define for run mode: apply keeps earlier edits after a stopped run, and archive approves its own map and diffs and keeps the known limits in `ARCHIVED.md`. Every other question goes to the user.
- Keep nothing only in the conversation. The slice folder is the state, so a stopped run resumes by being run again.

## Finding the slice

Take the argument in the same forms as `/jois-code:apply`: `slice <backlog>/<slice>`, `<backlog>/<slice>`, `<backlog> <slice>` (with or without the word `slice`), a slice name alone, a backlog name alone, and no argument. Drop a leading `slice`, then split on `/` or a space.

Never guess. When the argument does not name exactly one slice, ask the user with AskUserQuestion, and run no stage until the user answers.

Find the slices with Glob, narrowed by the words you have:

- Backlog and slice: `**/<backlog>/slices/<slice>/tasks.md` and `**/<backlog>/slices/<slice>/ARCHIVED.md`. One matching folder is the slice.
- One word: `**/<word>/slices/*/tasks.md` and `**/slices/<word>/tasks.md`. A backlog match lists its slices and asks. A slice match in one backlog uses it. Several matches, or both kinds, ask. None says nothing matched and asks.
- No word: `**/slices/*/tasks.md`, list the slices and ask.

Drop first every match whose path holds `.trees/`, `.scratch/`, `node_modules/`, `test/`, `tests/` or `sample/`. Use them only when nothing else is left, then list their paths and ask which one.

When the search finds nothing and the argument named a backlog, run `read-diagrams.mjs <backlog>` from the `jois-story-plan` skill folder and take the slices from its output. When no backlog was named, say no slices were found, say the scripts look only in the `.plans` folder of the current folder, and ask the user to type `<backlog>/<slice>`.

AskUserQuestion shows at most four options plus free text. When more than four slices qualify, print them all as plain text first and offer the first three by name plus the free-text answer.

Once the slice is settled, announce its backlog and name. A slice is the folder `<backlog>/slices/<slice>/`.

## Before the first stage

1. **Reduced slice.** When the folder holds `ARCHIVED.md` and no `tasks.md`, say the slice was archived and its working files are gone, run no stage and stop.
2. **Plan skill.** Look for `read-diagrams.mjs` in `~/.claude/skills/jois-story-plan/` and in this project's `.claude/skills/jois-story-plan/`. When it is in neither, say the plan skill is not installed, name `Install-Toolkit.ps1` and stop.
3. **Stale check.** Run `node <that folder>/read-diagrams.mjs <backlog> --slice <slice>` and read the whole output. When it says `STALE`, has a `changed:`, `missing:`, `new:` or `ambiguous:` line, or fails, run no stage, name each story by its Title, say the slice must be redrawn with `jois-story-plan` and stop. A `healed:` line alone does not stop the run.
4. **Artifact tool.** Read the `copies:` section of the step 3 output. Check that this session has the `Artifact` tool only when that section reports a `no copy` artboard. When it has not, run no stage and name each artboard with `no copy`, and say that apply and validate need the tool to open those artboards, so the run needs an interactive session. A slice with no `copies:` section, or whose artboards all have a copy, needs no such tool.
5. **Branch.** Read the branch with `git branch --show-current`. When it is empty (detached HEAD), `main` or `master`, say apply and archive commit only on another named branch, run no stage and stop.

## The loop

Repeat these steps. Count the fix rounds of this run as you go, and start at zero. A round for a `not met` claim and a round for an open review comment count in the same total.

1. **Reread the folder.** Read `tasks.md`, `validation.md`, `ARCHIVED.md` and `review-comments.md` (each when it exists) and `git rev-parse HEAD`. Never rely on what you remember of the earlier pass, because the context may have been compacted.
2. **Pick the stage.** Take the first row that holds, by the rules of the "Which command is next" table of the [Story to Code](../../../wiki/Story-To-Code.md) page:

   | The folder shows | Stage |
   | --- | --- |
   | `review-comments.md` holds a bug or quality entry with the status `open`, and fewer than two fix rounds are done this run | apply in fix mode |
   | A task in `tasks.md` is not ticked (`- [ ]`) | apply |
   | `validation.md` says `Validated: yes` and `ARCHIVED.md` records the same tested commit as `validation.md` | write-pr, or update-pr when the folder holds `review-comments.md` |
   | No `validation.md`, or `Validated: no`, or a `Tested commit:` that is not `git rev-parse HEAD` | validate |
   | `Validated: yes` at the current commit, and no `ARCHIVED.md` that records that tested commit | archive |

   The review row comes first because a comment from a reviewer is newer than every record in the folder. The file may be missing, and then the row never holds. Before you use the table, check `review-comments.md` for a story-change entry with the status `open` or `proposed`. When there is one, stop as the Stops section says and start no stage, because a fix would be built for stories that are about to change. A new-scope entry starts no fix and stops nothing.

   The write-pr row comes before the stale-validation row on purpose. Archive's own commit moves `HEAD`, so after archive the tested commit is no longer `HEAD`. Without that row the run would validate and archive again and never reach write-pr.

   When you cannot tell whether a record is newer than the code, start the earlier stage. Validate and archive refuse an unready slice, so an extra pass changes nothing.
3. **Start it** with the Skill tool, in this session:
   - apply: `jois-code:apply` with the argument `slice <backlog>/<slice> run`.
   - validate: `jois-code:validate` with the argument `slice <backlog>/<slice>`.
   - archive: `jois-code:archive` with the argument `slice <backlog>/<slice> run`.
   - apply in fix mode (the review row or a `not met` claim): `jois-code:apply` with the argument `slice <backlog>/<slice> fix`.
   - write-pr: `jois-git:write-pr`. It shows the PRs and names its confirmation word.
   - update-pr: `jois-git:update-pr`, when the slice folder holds `review-comments.md`. It shows the refresh and names its confirmation word. When it reports that the branch has no open PR, start `jois-git:write-pr` instead, because the file is left from a PR that was closed.
   - The Skill tool may refuse a stage that is not installed. Say which stage and name `Install-Toolkit.ps1` (`-Command jois-code` or `-Command jois-git`), and stop.
4. **Read the result** and decide as the next section says. After apply or archive, go back to step 1. After validate, read `validation.md` first.
   - A stage ends with its own summary, and often with a line that names the next command or says it stops. That ends the stage, not the run. Do not end the turn and do not print that line as your answer: go straight back to step 1 and start the next stage yourself. Only the Stops section ends the run.

A question a stage asks the user is the user's. Pass it on, wait for the answer and let the stage go on. Do not answer it, apart from the defaults listed in the Rules.

## Fixing failed claims and review comments

After validate, read the rows of `validation.md`. Both kinds of fix round share one cap of two per run.

- A `could not test` claim is checked first. When `validation.md` holds both `not met` and `could not test` claims, stop on the `could not test` claim as the Stops section says and start no fix round, because a fix cannot settle a claim that cannot be tested.
- An open bug or quality entry of `review-comments.md`, with fewer than two fix rounds done: start `jois-code:apply` with the argument `slice <backlog>/<slice> fix`, add one to the round count, append a bullet for the review round to `decisions.md`, then go back to step 1. The folder then says validate, and after it archive, because the fix commit makes the earlier records out of date.
- A `not met` claim, with fewer than two fix rounds done: start `jois-code:apply` with the argument `slice <backlog>/<slice> fix`, add one to the round count, append a bullet for the round to `decisions.md`, then go back to step 1. The folder then says validate, because the fix commit makes the earlier validation out of date.
- A `not met` claim after the second round: stop before archive and name each such claim with its evidence from `validation.md`. Say the user decides whether the story or the code is wrong.
- A bug or quality entry still `open` after the second round: stop and name each such entry with its evidence and location from `review-comments.md`. Say the user decides whether the comment or the code is right, and that the way out is to run `/jois-code:triage` to decline the entry (it becomes `replied`, which counts as done), or to fix it by hand.
- An entry with the status `replied` or `fixed` is done: the run starts no fix for it and counts it in no stop.
- Apply in fix mode that says "nothing to fix", refuses, or reports `blocked:` is a stop.

## Stops

Stop and name the reason when any of these holds. A stop changes nothing in the slice folder, so running the command again resumes from it.

- The slice is stale: name the stories and say the slice must be redrawn with `jois-story-plan`.
- A claim is `could not test`: name the claim and the reason validate gave, and say archive is not run.
- A stage reports `blocked:` or fails: show its question or its failing output.
- A stage asks a question the run has no default for and the user has not answered.
- Two fix rounds are done (claims and review comments together) and a claim is still `not met` or a bug or quality entry is still `open`.
- `review-comments.md` holds a story-change entry that is `open` or `proposed`: name the entry, say the slice must be redrawn with `jois-story-plan` once the superseding story is accepted, say `/jois-code:triage` must be run again, and start no fix.
- write-pr or update-pr shows its result and names its confirmation word. This is the final stop: end the turn there and push nothing.
- update-pr reports that the PR is up to date and names no confirmation word. This is the final stop too: the run ends there, and nothing is pushed.

At the final stop, say in one line that the code, fix and archive commits are on the branch, and that the changed commands and the commit rule must be installed together with `Install-Toolkit.ps1`, because an older commit rule may make archive ask for the word. Say that after the PR merges, `/jois-code:archive cleanup <backlog>/<slice>` removes the working files.

## Decision log

Write one bullet to `decisions.md` in the slice folder for each choice the run makes in place of the user. Apply and archive in run mode append their own bullets in the same format, so read the old text first and write it back with the new bullet added, and never drop an earlier bullet.

The format is one line per decision, with four fields separated by ` | `:

```
- <stage>: <question> | <options> | <choice> | <reason>
```

For this command the stage is `run`. A fix round is logged as `- run: validate reported a not met claim | fix or stop | fix round <n> | claims <ids> were not met at commit <short hash>`. A round for review comments is logged as `- run: review-comments.md holds open entries | fix or stop | fix round <n> | entries <comment ids> were open at commit <short hash>`.

Create the file only for the first bullet. When the run made no choice, write no file. The run writes no other file. The lifecycle of `decisions.md` is in [the file table](../../skills/jois-story-plan/references/plans-files.md), where the PR commands read it from. `review-comments.md` is a file of `/jois-code:triage`: the run reads it and never writes it.

## Resuming

- State lives in the slice folder alone.
- If the session is compacted or ends, run `/jois-code:run slice <backlog>/<slice>` again.
- It rereads the folder and starts at the stage the folder shows.
- The fix round count restarts at zero in a new run.
- A `review-comments.md` left from a closed PR is harmless: update-pr reports no open PR and the run starts write-pr.
