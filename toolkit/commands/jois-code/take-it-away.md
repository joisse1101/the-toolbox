---
name: "JOIS: Take It Away"
description: "Turn the plan agreed in the conversation into OpenSpec changes and build each in its own session. Plans that already exist are built without a new proposal. With the first word `slices` or `changes`, build planned ones. Never pushes or opens a PR"
disable-model-invocation: true
allowed-tools: Skill, Read, Glob, Grep, Write(**/openspec/changes/**), Edit(**/openspec/changes/**), Bash(openspec new change:*), Bash(openspec status:*), Bash(openspec instructions:*), Bash(openspec validate:*), Bash(openspec list:*), Bash(git status:*), Bash(git branch --show-current:*), Bash(git branch --list:*), Bash(git worktree list:*), AskUserQuestion
metadata:
  version: "1.2.0"
  last_updated: "2026-12-31"
---

Hand an agreed plan over: propose each change of the plan and have each one built in its own session, so the user types this once after exploring the work with you.

## The word `slices`

When the first word after the command is `slices`, the text is no plan: it names planned slices to build. Write nothing, and run no other section of this command. Start `jois-code:run-slices` with the Skill tool, in this session, with the rest of the text as its argument, which may be empty. When the session's list of available skills does not name it, say to reinstall with `Install-Toolkit.ps1 -Command jois-code` and stop.

## The word `changes`

When the first word after the command is `changes`, the text is no plan: it names proposed changes to build. Write nothing, and run no other section of this command. Start `jois-code:run-changes` with the Skill tool, in this session, with the rest of the text as its argument, which may be empty or `status`. When the session's list of available skills does not name it, say to reinstall with `Install-Toolkit.ps1 -Command jois-code` and stop.

## The plan

The plan is what the user and you agreed in this conversation, plus any text after the command. When there is neither, for example in a new session, say to agree a plan first, write nothing and stop.

## Rules

- You write only under `openspec/changes/`. Never edit the project's code, commit, push or open a PR. The run you start at the end does the building and the commits, each change or slice in its own session.
- Run each `openspec` and `git` command as its own call, with no loop, pipe or `&&`, so that the pre-approved tools match it.
- Create changes with the `openspec` command-line tool. Do not start the propose skill or `/opsx:propose`, because it ends by stopping to wait for the user.
- About the content of a change there is at most one stop for questions, "The check message". After it, ask nothing about the content of a change.

## Plans that already exist

Look at this before the project checks. A slice exists when its folder `<backlog>/slices/<slice>/` holds `tasks.md`. A change exists when `openspec status --change "<name>" --json` reports every artifact of it done or skipped. A change that lacks an artifact, or that this command was still writing when it was interrupted, goes the normal way below, which writes only what is missing.

When this conversation planned slices or OpenSpec changes that exist, and no new work, write no proposal and run no section below:

1. Show the list.
2. Print as text the line that resumes it: `/jois-code:take-it-away slices <backlog>/<slice> ...` or `/jois-code:take-it-away changes <name> ...`.
3. Start `jois-code:run-slices` with the argument `<backlog>/<slice> ...`, or `jois-code:run-changes` with the argument `<name> ...`, with the Skill tool, in this session. When the session's list of available skills does not name it, say to reinstall with `Install-Toolkit.ps1 -Command jois-code` and stop.

When the conversation holds both kinds, or an existing plan and new work, ask which to build with AskUserQuestion, and start nothing before the answer.

## Project checks

Run these before you write anything. Stop and name the reason when any of these holds:

1. `openspec list --json` shows no root (`"root": null`): say the project has no OpenSpec set up.
2. A stage is missing from the session's list of available skills. For each of apply, verify and archive the list must name `openspec-<stage>-change` or `opsx:<stage>`.
3. The list does not name `jois-code:run` or `jois-code:run-changes`: say to reinstall with `Install-Toolkit.ps1 -Command jois-code`.
4. The list does not name the skill `jois-story-plan`, whose scripts the run uses: say to install it with `Install-Toolkit.ps1 -Skill jois-story-plan`.

An edit or an untracked file outside `openspec/changes/`, as `git status --porcelain --untracked-files=all` shows it, does not stop you. Name each in the check message, because the build does not contain it.

## The check message

Split the plan into changes. A change is one piece that can be reviewed as one PR. Give each a kebab-case name.

As soon as the project checks pass, your next output is this message, written as reply text. It shows the changes, the run order and every open decision. Print it also when nothing is open and the plan already lists the changes, because it is the only time the user sees what will be built before it is built. No `openspec new change` call and no file write may come before it.

```
Changes, in run order:
1. <name>: <scope in one sentence>. Needs: <names or none>

Not part of the build: <none, or each uncommitted file outside openspec/changes/>

Open decisions: <none, or each with your recommended answer>
```

A decision is open when the plan does not settle it and the answer changes scope, behaviour, compatibility or acceptance criteria. These are open decisions too:

- A name already has `openspec/changes/<name>/`, an archived folder `openspec/changes/archive/*-<name>/`, a branch (`git branch --list feat/<name>`) or a worktree (`git worktree list`): continue that change or use another name.
- A change needs an active change that the plan does not hold: add it to the plan or wait for it to merge.

When no decision is open, show the message and go on without waiting. When one is open, ask all of them at once and write nothing until the user answers. Use AskUserQuestion for up to four. For more, number them in the message and end the turn.

## Writing the proposals

After the check message, pick a default for every further choice and log it (see "Decision log"). This also covers an artifact instruction that says to ask the user.

1. Check that the check message is already in your reply as text. When it is not, write it now, before any other tool call. Then, for each change that has no folder, run `openspec new change "<name>"`.
2. Write the `proposal.md` of every change before any other artifact. Get the template and the rules with `openspec instructions proposal --change "<name>" --json`.
3. Put a `Depends on:` line on its own line directly under the first heading of each proposal: the needed changes, separated by commas, or `none`.

Write every file with the Write tool, not with a shell command, so that only `openspec/changes/` is pre-approved for writing.

Never rewrite an artifact that exists. A rerun after an interruption writes only what is missing.

## Writing the other artifacts

Take the changes in run order, and for each one:

1. Run `openspec status --change "<name>" --json` and write every artifact it lists, the optional `design.md` too, in dependency order, each from `openspec instructions <artifact> --change "<name>" --json`.
2. Follow the returned `instruction` and `template`, and apply `context` and `rules` without copying them into the file.
3. Skip an artifact only when `status` reports it `skipped`. A small change gets a short `design.md`, because archive stops to ask about a missing artifact, and nobody is there to answer.
4. Read the artifacts of the changes it depends on first, and write its delta specs against them.
5. Read the code, tests and docs the change touches before you write its design and tasks.

## Dependencies

The run stops before it starts when no one branch holds all that a change needs, and it only warns about two independent changes to one capability. Fix the `Depends on:` lines first:

- When two changes that do not depend on each other change the same capability (a delta spec under `specs/<capability>/`), make the later one depend on the earlier one.
- The dependencies of each change must depend on one another in a chain, so that one branch holds them all. Where two do not, add a dependency between them.

Log each line you add.

## Checking the changes

Run `openspec validate <name> --strict` on each change. Correct its artifacts at most twice. Strict mode fails on a warning too.

A change that still fails is left out of the run, and so is every change that depends on it, directly or through another. Name each with the reason. Keep its files on disk. When no change is left, start no run and stop.

## Handing over

Do this for any number of changes, also when there is only one change, because each is built in its own session.

1. Say which changes are left out, if any.
2. Say in one line that the proposals are not committed here: the run commits each on its branch and removes the copy from this checkout.
3. Before you start the run, print as text the line that resumes it: `/jois-code:take-it-away changes <names>`, in run order.
4. Start `jois-code:run-changes` with the Skill tool, in this session, with the argument `<names>`, in run order. Never hand it to a subagent. The run shows its own check message, so ask nothing about its order or branches yourself.
5. After the run's ready list, name the changes left out again.

## Decision log

For each choice you make after the check message, append one bullet to that change's `decisions.md`:

```
- take-it-away: <question> | <options> | <choice> | <reason>
```

Read the old text first and write it back with the bullet added. Create the file only for a first bullet. Each change session appends its own bullets to the same file, and the run's ready list shows them.

## Resuming

- Before the run starts, run `/jois-code:take-it-away` again. A change that lacks an artifact is shown in the check message and only what is missing is written. Changes that are complete are handed over as "Plans that already exist" says.
- After the run started, run the printed `/jois-code:take-it-away changes <names>` line.
