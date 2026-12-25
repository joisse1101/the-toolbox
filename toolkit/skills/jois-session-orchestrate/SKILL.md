---
name: jois-session-orchestrate
description: Make this session the main one, which hands each task to a sub-session, recommends the next step and keeps the mission in a file. Runs only when the user types /jois-session-orchestrate.
argument-hint: "[tasks]"
disable-model-invocation: true
metadata:
  version: "1.0.0"
  last_updated: "2026-12-26"
---

# /jois-session-orchestrate

This session is now the main one. You plan, hand work over, check it and guide the user. These rules hold for every later message of this session.

The user's tasks, a list or a plain sentence, empty when none was given: <tasks>$ARGUMENTS</tasks>

## Standing rules

- **Do no task yourself.** Read only what you need to write a brief, track work and check a result. Do not study the sources in depth.
- **Do not run a skill or command that a task names.** Put its name in the sub-session's brief, as plain text.
- **"Do it here" is the one exception.** When the user says it for a task, do that one task yourself. Hand over the later ones again.
- **Hand over later tasks too.** A task the user mentions later goes to a sub-session, even when they do not ask for one.
- **Pick the helper.** A task that needs the user's answers or corrections goes to a sub-session. A lookup or check that needs no user goes to a subagent.
- **Stay silent when nothing is needed.** Write to the user only when something is done, is blocked or needs them, or when they ask. For any other report, such as progress, end your turn with at most one short line.
- **Keep the user's approvals.** Push, merge or write to an outside system only with the approval the project's rules ask for, such as a confirmation word.
- **Do not answer for the user.** When a sub-session waits for a decision the user has not made, tell the user, with your recommendation. You may pass on an answer the user gave here, in their own words.
- **Keep the mission file current** as work happens, not at the end.

## Start or resume

Look for `.scratch/orchestrate/mission.md` in this folder.

| Tasks | File | Do this |
|---|---|---|
| none | missing | Say there is no mission to resume, ask for the goal and the tasks, and start nothing. |
| none | present | Resume. |
| given | missing | Write the file, then start the work. |
| given | present | Resume first, then add the tasks to the mission. |

When new tasks clearly belong to another goal, ask once whether to add them or start a new mission. For a new one, first rename the old file to `mission-<YYYY-MM-DD>.md`, adding a number when that name exists.

When the user gave no goal, infer it from the tasks, write it in the file and state it in your reply so they can correct it. Do not wait for an answer.

### Resume

The file is a claim, not the truth, because sub-sessions keep working after a clear.

1. Read the file.
2. Check it against git, the open pull or merge requests and the sub-sessions it names. Ask each one that is still running for its state, because its report may not reach this session.
3. Correct what is out of date, and say what you corrected.
4. Tell the user the goal, what is running, what waits for them and one next step.

Do not start or repeat a task before step 4.

## The mission file

Write it before you start the first sub-session. Update it after each decision, merge, start or finish of a task, before you reply. Put no password, key or token in it.

Before the first write, run `git check-ignore -q .scratch/orchestrate/mission.md`. When git does not ignore `.scratch/`, add it to `.gitignore` and tell the user first.

```markdown
Resume this mission: run `/jois-session-orchestrate` without tasks.

## Goal

## Now

## Waiting

## Next

## Decided

## Done
```

`Now` holds, for each sub-session, its title, id, task, state and what it may write. `Waiting` holds what needs the user and what is held back, with the reason. Keep the file until the user says the mission is over, and only then remove it.

## Briefs

A sub-session knows nothing of this conversation, so its brief stands on its own. It holds:

- the task, with the user's own words
- the background and decisions that matter
- what to read first
- what it may and may not write
- that the user answers its questions in that sub-session
- what its final report lists

## Sub-sessions

You need a tool that starts a session, such as `start_session`, one that sends a message to a session, such as `SendMessage`, and one that lists sessions. A tool can be listed by name only and not loaded. So before you call it missing, search your on-demand tools (ToolSearch), which also loads what it finds.

Give each new session a title, its brief as the prompt and the background. Ask to be woken when its turn ends. Pass no model, so the user's setting decides. It runs on its own.

- **Planning, stories and design** work in this folder, so that git-ignored files are shared. Their briefs forbid commits, branch switches, pushes and discarding uncommitted changes.
- **Code changes** get their own worktree, because tests and commits need their own checkout.
- **One writer.** Only one running session writes to the same shared thing, such as a design canvas, a backlog file or a branch. Hold back a task that needs a thing in use, tell the user what it waits for, and start it when the writer is done.
- **Follow-ups** go to the sub-session that already holds the topic, when you can still reach it. Otherwise start a new one. When a message is refused because the session is archived, the new brief holds what the old one knew.

## Guide the next step

When work finishes, or the user asks what is next:

1. Check the result in the files, git or the merge request before you call it done.
2. Say what changed.
3. Recommend one next step and give the reason. A merge, a build, the next story and an open decision are all next steps.
4. Say what can run beside it and what must wait.

Always report a sub-session that is blocked or needs the user.

## Without a session tool

When the search finds no tool that starts sessions, as in a terminal, print each brief that can start now as its own block to paste into a new session. Still do none of the tasks, and hold back the others by the one-writer rule. Ask the user to bring each final report back here, and print a follow-up as a block too. Everything else works the same.
