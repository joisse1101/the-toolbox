---
name: "JOIS: Run"
description: "Start only when the user asks or from /jois-code:take-it-away. Carry planned work to committed branches: `slice <backlog>/<slice>` (build to PR; `--no-pr` stops after archive), `change <name>` (`--unattended` asks nothing) or `changes <name> ...` (OpenSpec apply, verify, archive). Never pushes, opens a PR or merges without the user's word"
allowed-tools: Skill, Read, Glob, Write(**/slices/*/decisions.md), Edit(**/slices/*/decisions.md), Write(**/openspec/changes/*/tasks.md), Edit(**/openspec/changes/*/tasks.md), Write(**/openspec/changes/*/decisions.md), Edit(**/openspec/changes/*/decisions.md), Write(**/openspec/changes/archive/*/decisions.md), Edit(**/openspec/changes/archive/*/decisions.md), Bash(git status:*), Bash(git rev-parse:*), Bash(git branch --show-current:*), Bash(git log:*), Bash(git diff:*), Bash(git switch:*), Bash(git restore --source=*), Bash(git add:*), Bash(git commit:*), Bash(git merge-base:*), Bash(git range-diff:*), Bash(git rev-list:*), Bash(git ls-tree:*), Bash(git worktree list:*), Bash(openspec validate:*), Bash(openspec list:*), Bash(node *jois-story-plan*read-diagrams.mjs*), AskUserQuestion
metadata:
  version: "1.12.0"
  last_updated: "2026-12-31"
---

Run the stages after plan for one slice written by `jois-story-plan`, so the user types one command instead of one per stage.

The command has three forms. The slice form, `/jois-code:run slice <backlog>/<slice>`, is described in every section down to "Resuming". The change form, `/jois-code:run change <name>`, takes one OpenSpec change through apply, verify and archive, and has its own sections under "The change form". The changes form, `/jois-code:run changes <name> ...`, does the same for several changes, each on its own branch, and has its own sections under "The changes form". An argument that starts with the word `change` is always the change form, and one that starts with the word `changes` is always the changes form.

## Files this command writes

This command writes one file in the slice folder: `decisions.md`, one bullet appended per choice made where a stage would have asked the user. It is created only when there is a first bullet. It only reads `review-comments.md`, which `/jois-code:triage` writes and apply's fix mode marks. The stages it starts write the other files. `/jois-code:archive` removes `decisions.md` and `review-comments.md` with the other working files when it runs, after a local backup, and copies the decision bullets into `ARCHIVED.md`. The lifecycle of each file is in [the file table](../../skills/jois-story-plan/references/plans-files.md).

## Rules

- You drive the stages. You never implement a task, write a wiki page or commit.
- Start every stage with the Skill tool in this session. Never hand a stage to a subagent, because the stages start subagents of their own.
- Never run `git push`, open a PR or merge one. Pushing and opening or refreshing the PR happen only inside write-pr or update-pr, after the user types that command's confirmation word. The run makes no host call itself.
- Answer a question yourself only for the defaults the stages define for run mode: apply keeps earlier edits after a stopped run, and archive approves its own map and diffs and keeps the known limits in `ARCHIVED.md`. Every other question goes to the user, except with `--no-pr`.
- Keep nothing only in the conversation. The slice folder is the state, so a stopped run resumes by being run again.

## Running with --no-pr

`/jois-code:run slice <backlog>/<slice> --no-pr` runs unattended and ends before the PR stage. The flag comes after the slice, and only the slice form takes it. With it, this section overrides the other slice sections and the stages' own text.

**No questions.** Never call AskUserQuestion or wait for an answer in any other way, neither in the run nor in a stage it started, because nobody is there and the session would hang. Read `decisions.md` in the slice folder once the slice is settled, and again before you treat any question as a stop. When a line `- take-it-away: <question> | <options> | <choice> | answered by the user before the run` answers the question, use its `<choice>` and log nothing new. The defaults in the Rules still apply. Every other question is a stop.

**The end.** Start neither write-pr nor update-pr, also for a reduced slice and when `review-comments.md` exists. Where the run would start one, end with `Ready:` instead, once the slice is archived, its tested commit is current and `git status --porcelain --untracked-files=all` shows nothing of it uncommitted. An uncommitted file of the slice is a stop that names it. The write-pr row of the table holds only when the recorded commit is current, so otherwise a later row applies.

**The last line.** Wait for or stop every background agent a stage started. Then make the last line of your answer one of these, with nothing after it, not even the line about installing under "Stops":

- `Ready: <backlog>/<slice>`
- `Blocked at <stage>: <reason or question>`, at every stop, those before the first stage included. `<stage>` is the last stage this run started (`apply`, fix mode included, `validate` or `archive`), or `checks` when it started none. A question keeps its options in the line.

## Finding the slice

When the argument starts with the word `change` or `changes`, this is not a slice. Look for no slice and run none of the slice sections. For `change`, follow "The change form" below instead. For `changes`, follow "The changes form" below instead.

Set a trailing `--no-pr` aside (see "Running with --no-pr"). Take the rest of the argument in the same forms as `/jois-code:apply`: `slice <backlog>/<slice>`, `<backlog>/<slice>`, `<backlog> <slice>` (with or without the word `slice`), a slice name alone, a backlog name alone, and no argument. Drop a leading `slice`, then split on `/` or a space.

Never guess. When the argument does not name exactly one slice, ask the user with AskUserQuestion, and run no stage until the user answers.

Find the slices with Glob, narrowed by the words you have:

- Backlog and slice: `**/<backlog>/slices/**/<slice>/tasks.md` and `**/<backlog>/slices/**/<slice>/ARCHIVED.md`. One matching folder is the slice.
- One word: `**/<word>/slices/**/tasks.md`, `**/<word>/slices/**/ARCHIVED.md`, `**/slices/**/<word>/tasks.md` and `**/slices/**/<word>/ARCHIVED.md`. A backlog match lists its slices and asks. A slice match in one backlog uses it. Several matches, or both kinds, ask. None says nothing matched and asks.
- No word: `**/slices/**/tasks.md` and `**/slices/**/ARCHIVED.md`, list the slices and ask.

`**` also matches no folder, so each pattern finds a slice in `slices/<slice>/` and in `slices/archived/<slice>/`. The slice name is the folder that directly holds the file, never `archived`. When one slice of a backlog matches in both places, list the two paths and ask which one.

Drop first every match whose path holds `.trees/`, `.scratch/`, `node_modules/`, `test/`, `tests/` or `sample/`. Use them only when nothing else is left, then list their paths and ask which one.

When the search finds nothing and the argument named a backlog, run `read-diagrams.mjs <backlog>` from the `jois-story-plan` skill folder and take the slices from its output. When no backlog was named, say no slices were found, say the scripts look only in the `.plans` folder of the current folder, and ask the user to type `<backlog>/<slice>`.

AskUserQuestion shows at most four options plus free text. When more than four slices qualify, print them all as plain text first and offer the first three by name plus the free-text answer.

Once the slice is settled, announce its backlog and name. A slice is the folder `<backlog>/slices/<slice>/`, or `<backlog>/slices/archived/<slice>/` once archive has moved it.

## Before the first stage

1. **Reduced slice.** A folder that holds `ARCHIVED.md` and no `tasks.md` is reduced to its record, in `slices/<slice>/` or in `slices/archived/<slice>/`. Read the `Tested commit` row of the `## Validation` table of `ARCHIVED.md` and check it as "Pick the stage" says. When it is current, skip steps 2 to 4, because a reduced slice has no plan to check, do step 5, then start the PR stage as the loop says. When it is not current, or there is no tested commit, say the slice was archived and its working files are gone, name the restore command `node <plan skill folder>/remove-working-files.mjs <backlog> <slice> --restore` (the folder found as step 2 says), run no stage and stop.
2. **Plan skill.** Look for `read-diagrams.mjs` in `~/.claude/skills/jois-story-plan/` and in this project's `.claude/skills/jois-story-plan/`. When it is in neither, say the plan skill is not installed, name `Install-Toolkit.ps1` and stop.
3. **Stale check.** Run `node <that folder>/read-diagrams.mjs <backlog> --slice <slice>` and read the whole output. When it says `STALE`, has a `changed:`, `missing:`, `new:`, `ambiguous:` or `format:` line, or fails, run no stage, name each story by its Title, say the slice must be redrawn with `jois-story-plan` and stop. For a `format:` line there is no story to name: say the slice has no `## Data model` section because it predates it, and must be redrawn with `jois-story-plan`. A `healed:` line alone does not stop the run.
4. **Artifact tool.** Read the `copies:` section of the step 3 output. Check that this session has the `Artifact` tool or `mcp__claude-artifacts__read_file` only when that section reports a `no copy` artboard. When it has neither, run no stage and name each artboard with `no copy`, and say that apply and validate need one of the two tools to open those artboards, so the run needs an interactive session. A session with only `mcp__claude-artifacts__read_file` does not stop. A slice with no `copies:` section, or whose artboards all have a copy, needs no such tool.
5. **Branch.** Read the branch with `git branch --show-current`. When it is empty (detached HEAD), `main` or `master`, say a run's commits belong on a feature branch, so create one first (for example `git switch -c feat/<name>`) and run again, run no stage and stop.

## The loop

Repeat these steps. Count the fix rounds of this run as you go, and start at zero. A round for a `not met` claim and a round for an open review comment count in the same total.

1. **Reread the folder.** Read `tasks.md`, `validation.md`, `ARCHIVED.md` and `review-comments.md` (each when it exists) and `git rev-parse HEAD`. Never rely on what you remember of the earlier pass, because the context may have been compacted.
2. **Pick the stage.** Take the first row that holds, by the rules of the "Which command is next" table of the [Story to Code](../../../wiki/user-guide/Story-To-Code.md) page:

   A reduced slice is decided before the table: when its tested commit is current, the stage is update-pr, and otherwise stop as step 1 of "Before the first stage" says.

   | The folder shows | Stage |
   | --- | --- |
   | `review-comments.md` holds a bug or quality entry with the status `open`, and fewer than two fix rounds are done this run | apply in fix mode |
   | A task in `tasks.md` is not ticked (`- [ ]`) | apply |
   | `validation.md` says `Validated: yes` and `ARCHIVED.md` records the same tested commit as `validation.md` | write-pr, or update-pr when the folder holds `review-comments.md` |
   | No `validation.md`, or `Validated: no`, or a `Tested commit:` that is not current | validate |
   | `Validated: yes` at a current commit, and no `ARCHIVED.md` that records that tested commit | archive |

   The review row comes first because a comment from a reviewer is newer than every record in the folder. The file may be missing, and then the row never holds. Before you use the table, check `review-comments.md` for a story-change entry with the status `open` or `proposed`. When there is one, stop as the Stops section says and start no stage, because a fix would be built for stories that are about to change. A new-scope entry starts no fix and stops nothing.

   A record's commit is current when it equals `git rev-parse HEAD`, or when `git merge-base --is-ancestor <commit> HEAD` succeeds and `git diff --name-only <commit> HEAD` lists only paths under `wiki/`, the root `CLAUDE.md`, this slice's own `ARCHIVED.md`, `source.json` or `tasks.md`, or deletions of the slice's own working files and `designs/` copies, as `git diff --name-only --diff-filter=D <commit> HEAD` lists them; the slice's own files are those in `slices/<slice>/` and in `slices/archived/<slice>/`, and a file that only moved between the two counts too, such as the user's own `notes.md`. A `CLAUDE.md` in a subfolder counts as a change. An edit to a `designs/` copy or to a working file other than `tasks.md` counts as a change.

   **A rewritten commit.** The PR stage may rebase the branch. When `git merge-base --is-ancestor <commit> HEAD` fails, look for the commit's copy. `<base>` here is `origin/main`, or `origin/master` when there is no `main`; without such a remote branch, use the local `main` or `master`.

   1. Read the commit's author line with `git log -1 --format="%ae|%at|%s" <commit>`. When the commit is not in the local repository, there is no copy.
   2. Run `git log --format="%H|%ae|%at|%s" <base>..HEAD`. Exactly one line must have the same author email, author date and subject. Its commit is `<copy>`. With none or several, there is no copy.
   3. Let `<n>` be the number that `git rev-list --count <base>..<copy>` prints. Run `git range-diff <commit>~<n>..<commit> <copy>~<n>..<copy>`.
   4. The copy counts only when the output has `<n>` pairs and every one is `=`.

   A copy takes the place of `<commit>` in the rule above. With no copy, the commit is not current.

   The write-pr row comes before the stale-validation row on purpose: once `ARCHIVED.md` records the tested commit, the run goes on to the PR. Archive's own commit moves `HEAD` but changes no code, so it does not make the validation out of date.

   When you cannot tell whether a record is newer than the code, start the earlier stage. Validate and archive refuse an unready slice, so an extra pass changes nothing.
3. **Start it** with the Skill tool, in this session:
   - apply: `jois-code:apply` with the argument `slice <backlog>/<slice> run`.
   - validate: `jois-code:validate` with the argument `slice <backlog>/<slice>`.
   - archive: `jois-code:archive` with the argument `slice <backlog>/<slice> run`.
   - apply in fix mode (the review row or a `not met` claim): `jois-code:apply` with the argument `slice <backlog>/<slice> fix`.
   - write-pr: `jois-git:write-pr`. It shows the PRs and names its confirmation word.
   - update-pr: `jois-git:update-pr`, when the slice folder holds `review-comments.md` or the slice is reduced. It shows the refresh and names its confirmation word. When it reports that the branch has no open PR, start `jois-git:write-pr` instead, because no PR was opened yet or it was closed.
   - The Skill tool may refuse a stage that is not installed. Say which stage and name `Install-Toolkit.ps1` (`-Command jois-code` or `-Command jois-git`), and stop.
4. **Read the result** and decide as the next section says. After apply or archive, go back to step 1. After validate, read `validation.md` first.
   - A stage ends with its own summary, and often with a line that names the next command or says it stops. That ends the stage, not the run. Do not end the turn and do not print that line as your answer: go straight back to step 1 and start the next stage yourself. Only the Stops section ends the run.

A question a stage asks the user is the user's. Pass it on, wait for the answer and let the stage go on. Do not answer it, apart from the defaults listed in the Rules. With `--no-pr`, follow "Running with --no-pr" instead.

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
- write-pr or update-pr stops on a rebase conflict: show the files and the commit it named, and start no fix round.
- write-pr or update-pr stops on uncommitted changes that block its rebase: show the files it named, and start no fix round.
- write-pr or update-pr stops on a failed test run: show its failing output, and start no fix round.
- write-pr or update-pr shows its result and names its confirmation word. This is the final stop: end the turn there and push nothing.
- update-pr reports that the PR is up to date and names no confirmation word. This is the final stop too: the run ends there, and nothing is pushed.

At the final stop, unless the run has `--no-pr`, say in one line that the code, fix and archive commits are on the branch, and that the changed commands and the commit rule must be installed together with `Install-Toolkit.ps1`, because an old copy of the commit rule or of the archive guidance may make archive ask for the word.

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

## The change form

`/jois-code:run change <name>` takes one OpenSpec change from unticked tasks to an archived, committed change on a feature branch. The stages are OpenSpec's own: apply, then verify (OpenSpec's read-only check that the code matches the change's tasks, specs and design), then archive in run mode. Apply, verify and archive mean the stage in either form: the OpenSpec 2 skills `openspec-apply-change`, `openspec-verify-change` and `openspec-archive-change`, or the OpenSpec 1 commands `opsx:apply`, `opsx:verify` and `opsx:archive`. The change form ends with a summary of the branch and starts no PR stage. Nothing in the slice sections applies to it, except that the stages run in this session and that a stopped run resumes by being run again.

### Finding the change

The word `change` is required, so a bare word stays a slice name. Set a trailing `--unattended` aside (see "Running with --unattended"). Take the name after `change`. When there is none, list the active changes with `openspec list` (or Glob `openspec/changes/*/tasks.md`, ignoring the `archive` folder), ask which one with AskUserQuestion, and run no stage until the user answers. A change is the folder `openspec/changes/<name>/`.

### Rules of the change form

- You drive the stages. You never implement a task or write a wiki page. You commit only what "Committing what a stage leaves uncommitted" says, and the work-in-progress commit of a blocked change in "The changes form".
- Start every stage with the Skill tool in this session. Never hand a stage to a subagent, because the stages start subagents of their own.
- Never run `git push`, open a PR or merge one. The change form never starts write-pr or update-pr, and makes no host call.
- Write only two things: the fix groups you append to the change's `tasks.md`, and `decisions.md` in the change folder. The one exception is "The changes form", which also restores a change folder onto its branch and makes that work-in-progress commit.
- Run neither `openspec config profile` nor `openspec update`, and change none of the user's OpenSpec settings.
- Answer a question yourself only for the two answers archive's run mode defines (see "Archive in run mode"). Every other question goes to the user, except with `--unattended`.
- Keep nothing only in the conversation. The change folder is the state, so a stopped run resumes by being run again.

### Opus session

Say once, before the checks, that an Opus session suits this run, and that this command cannot set the session model. Then go on. Do not stop or ask because of the model, because the run has no way to act on the answer.

### Running with --unattended

`/jois-code:run change <name> --unattended` runs with nobody there. The flag comes after the name, and only the change form takes it. With it, this section overrides the other change form sections and the stages' own text.

**No questions.** Never call AskUserQuestion or wait for an answer in any other way, neither in the run nor in a stage it started, because nobody is there and the session would hang. Read the change's `decisions.md` once the change is settled, and again before you treat any question as a stop. When a line `- take-it-away: <question> | <options> | <choice> | answered by the user before the run` answers the question, use its `<choice>` and log nothing new. The two answers of "Archive in run mode" and the stages' run-mode defaults still apply. Every other question is a stop, a missing change name included.

**What verify left.** Before you start archive, append `- run: opsx:verify left warnings | fix or leave | leave | <short names>` to the change's `decisions.md`, naming the warnings and suggestions of the last verify, because nobody reads this session. Write no bullet when it reported none. Leave the file uncommitted: archive moves it with the change folder, and the archive commit, or the run's own commit after archive, takes it.

**The end.** Print the final summary in short. The change is ready once it is archived on this branch and `git status --porcelain --untracked-files=all` lists nothing but other changes' folders. Another uncommitted file is a stop that names it. A change already archived on this branch at the start is ready without a stage.

**The last line.** Wait for or stop every background agent a stage started. Then make the last line of your answer one of these, with nothing after it, not even the line about installing under "The final summary":

- `Ready: <name>`
- `Blocked at <stage>: <reason or question>`, at every stop, those before the first stage included. `<stage>` is the last stage this run started (`apply`, `verify` or `archive`), or `checks` when it started none. A question keeps its options in the line.

### Before the first stage of a change

Stop with nothing changed, and name the reason, when any of these holds:

1. **Branch.** Read the branch with `git branch --show-current`. When it is empty (detached HEAD), `main` or `master`, say a run's commits belong on a feature branch, so create one first (for example `git switch -c feat/<name>`) and run again, run no stage and stop.
2. **The change exists.** When `openspec/changes/<name>/` does not exist, look for `openspec/changes/archive/*-<name>/`. When it is there, go to the final summary below, because a change that is archived needs no stage. When neither exists, say so and stop.
3. **Valid change.** Run `openspec validate <name> --strict`. When it fails, show its output, run no stage and stop. An archived change skips this check.
4. **Stages installed.** For each of apply, verify and archive, look in the session's list of available skills (the skills and commands Claude Code shows this session, which the Skill tool can start). A stage counts as installed when that list names `openspec-<stage>-change` (OpenSpec 2) or `opsx:<stage>` (OpenSpec 1), where `<stage>` is `apply`, `verify` or `archive`. Use no Glob and read no file for this, because Glob does not follow the links that OpenSpec 2 puts in `~/.claude/skills/`, and a user's settings may block reads outside the project. Remember for each stage whether the skill (OpenSpec 2) or the command (OpenSpec 1) was found, and take the skill when the list names both. When the list names neither for a stage, say which stage is missing, name the two names you looked for, run no stage and stop. For a missing verify, say that verify is an optional OpenSpec workflow that the user turns on by adding verify in `openspec config profile` and then running `openspec update` from a folder that holds `openspec/`, and that the run runs neither command. Check this before the first stage, because apply would commit work before the run found out that verify is missing.
5. **Clean tree.** Run `git status --porcelain --untracked-files=all`. When the branch is not `feat/<name>` and an edit or an untracked file lies outside `openspec/changes/`, name each such file, run no stage and stop, because the run would commit it as the change's own. On `feat/<name>` these files do not stop the run, because a stopped run of this change left them there. An archived change skips this check.

### The change loop

Repeat these steps. Count the fix rounds of this run and start at zero. Remember whether this run has seen a verify result with no CRITICAL issue.

1. **Reread the folder.** Read `openspec/changes/<name>/tasks.md` (or find `openspec/changes/archive/*-<name>/`) and run `git rev-parse HEAD`. Never rely on what you remember of the earlier pass, because the context may have been compacted.
2. **Pick the stage.** When this run's archive has moved the change, or when the stage about to start is verify, first do "Committing what a stage leaves uncommitted". Do this before you read the two archived rows of the table, so that an uncommitted archive is not read as "archived elsewhere". Then take the first row that holds:

   | The folder shows | Stage |
   | --- | --- |
   | The change is under `openspec/changes/archive/*-<name>/` and `git log <base>..HEAD` touches that folder | final summary |
   | The change is under `openspec/changes/archive/*-<name>/` and this branch did not add it | stop: archived elsewhere |
   | A task in `tasks.md` is not ticked (`- [ ]`) | apply |
   | Every task is ticked, and no verify of this run has reported zero CRITICAL issues yet | verify |
   | A verify of this run reported no CRITICAL issue | archive |

   The base is `main`, or `master` when there is no `main`. Verify writes no file, so a run that starts with every task ticked runs verify first, even when an earlier run already did.
3. **Start it** with the Skill tool, in this session:
   - apply: `openspec-apply-change` (OpenSpec 2) or `opsx:apply` (OpenSpec 1) with the argument `<name>`.
   - verify: `openspec-verify-change` (OpenSpec 2) or `opsx:verify` (OpenSpec 1) with the argument `<name>`.
   - archive: `openspec-archive-change` (OpenSpec 2) or `opsx:archive` (OpenSpec 1) with the argument `<name> run`.
   - Use the name found in "Stages installed", and the same name for every start of that stage in this run.
   - The Skill tool may refuse a stage that is not installed. Say which stage, run no more stages and stop.
4. **Read the result** and decide as the next section says. After apply or archive, go back to step 1. After verify, read its issues first.
   - A stage ends with its own summary, and often with a line that names the next command. That ends the stage, not the run. Do not end the turn and do not print that line as your answer: go straight back to step 1 and start the next stage yourself. Only the stops end the run.

A question a stage asks the user is the user's. Pass it on, wait for the answer and let the stage go on. Do not answer it, apart from the two answers in "Archive in run mode". With `--unattended`, follow "Running with --unattended" instead.

### Committing what a stage leaves uncommitted

A stage may commit its own work or leave it uncommitted, depending on the guidance and rules that are installed. The run commits what is left, with or without the apply guidance, the archive guidance and the commit rule, so that the result is the same in every project.

Do this at two points: before you start verify, and after archive moved the change in this run. The first point also covers a rerun that finds every task ticked and the change's edits uncommitted. Never do it after a stage that reported `blocked:` or failed.

List the uncommitted files with `git status --porcelain --untracked-files=all`. When it lists none of the stage's own files, because the stage committed already, make no commit.

- Before verify, the change's own files are every uncommitted file except other change folders, active and archived.
- After archive, archive's own files are `openspec/changes/<name>/`, its archived folder `openspec/changes/archive/<date>-<name>/`, and `openspec/specs/<capability>/spec.md` for each capability in the change's delta specs. Leave every other file uncommitted.

Commit on the current branch, one commit per concern, with the message `type(scope): subject`. No subject says `wip`, because a `wip` subject means a blocked change. Stage by explicit path with `git add -- <path> ...`, leaving out a path that is already staged as removed or renamed away. Then run `git commit -m "<type>(<scope>): <subject>" -- <path> ...` and name every path of that commit, the old path of a removed or renamed file included. Naming the paths on `git commit` keeps another change's folder out, even when its files are already staged. Never use `git add .` or `git add -A`, and never push. These commits are not choices, so log no `decisions.md` bullet for them.

When a hook or git refuses the commit, stop and show its output.

### Reading verify and fixing it

After verify, read its labels CRITICAL, WARNING and SUGGESTION. When you cannot find them in the output, stop and show the output, because a new OpenSpec version may have renamed them and you must not guess.

- No CRITICAL issue: remember the warnings and suggestions for the final summary, add no task and go back to step 1. The folder then says archive. Warnings and suggestions never become tasks.
- A CRITICAL issue, with fewer than two fix rounds done: append one group to `openspec/changes/<name>/tasks.md`, add one to the round count, log the round in `decisions.md`, then go back to step 1. The new unticked tasks send the loop to apply, and then to verify again.
- A CRITICAL issue after the second round: stop before archive. Name each such issue with its file, and say the user decides whether the spec or the code is wrong.

Read the old text of `tasks.md` first and write it back with the group added, and never change an earlier line. The group has one unticked task per CRITICAL issue and a last task that runs the project's test commands, so the last group of the change still ends with the test task. Number it after the last group:

```
## <n>. Fix round <r> (from opsx:verify)

- [ ] <n>.1 Fix: <issue>, in <file>
- [ ] <n>.<k> Run the project's test commands and fix any failure
```

The fix group stays in the archived change as a record. The cap of two rounds restarts at zero in each run, because a user who reruns after a stop has looked at the issue.

### Archive in run mode

Start archive by the name found in "Stages installed", `openspec-archive-change` or `opsx:archive`, with the argument `<name> run`. The word `run` lives in that one call's argument and never in a file, so a later manual `/opsx:archive` is never put into run mode by mistake. In run mode archive does two things without asking, and each is a `decisions.md` bullet:

- It names the change when archive asks which one: answer with `<name>`.
- It syncs the delta specs into the main specs: answer yes.

With the archive guidance installed, archive commits the archive without the confirmation word, as it does in every mode. What archive leaves uncommitted, the run commits, as "Committing what a stage leaves uncommitted" says. Neither commit is a run-mode choice, so neither is logged.

Every other question goes to the user, including a warning about incomplete artifacts. Archive's own checks still apply, such as the docs check, and a failed check stops the run: name the missing page, task or check. When archive still asks for the confirmation word, an old commit rule or old guidance blocks are installed. That is a stop, not a failure: say to reinstall with `Install-Toolkit.ps1` and run `/jois-init:opsx`.

### Stops of the change form

Stop and name the reason when any of these holds. A stop changes nothing in the change folder beyond what the stages and the run's own two writes left, so running the command again resumes from it.

- A check before the first stage fails.
- A stage reports `blocked:` or fails: show its blocked task, its question or its failing output.
- A stage asks a question the run has no default for and the user has not answered.
- Verify's output has no CRITICAL, WARNING or SUGGESTION labels that you can read.
- Two fix rounds are done and a CRITICAL issue is still reported.
- The change is archived, but this branch did not add it: say it was archived elsewhere and start no stage.
- Archive's check fails, or archive asks for the confirmation word.
- A hook or git refuses a commit of "Committing what a stage leaves uncommitted": show its output.
- The final summary is printed. This is the final stop: end the turn there and push nothing.

### The final summary

When the change is archived on this branch, start no stage and print the summary:

- The branch name.
- The commits since the base, from `git log --oneline <base>..HEAD`.
- The warnings and suggestions of the last verify of this run. When the run resumed after archive, say verify output was not recorded.
- The fix rounds of this run, with their issues.
- The bullets of `decisions.md`, read from the archived folder.
- Each file left uncommitted, from `git status --porcelain --untracked-files=all`. Say none when there is none.

Then say the next steps are the user's: review the branch, then `/jois-git:write-pr`. The change form never starts write-pr or update-pr, pushes nothing and opens no PR. Say in one line that the run command, the commit rule and the archive guidance must be installed together, with `Install-Toolkit.ps1` and then `/jois-init:opsx` in projects that use the archive block, because an old copy of the commit rule or of the archive block may make archive ask for the word.

### Decision log of the change form

Write one bullet to `openspec/changes/<name>/decisions.md` for each choice the run makes in place of the user. Archive in run mode appends its own bullets in the same format, so read the old text first and write it back with the new bullet added, and never drop an earlier bullet. The folder moves under `openspec/changes/archive/` with the change, so after archive read the file from there.

The format is the same four fields as the slice form, with the stage `run`:

```
- run: <question> | <options> | <choice> | <reason>
```

A fix round is logged as `- run: opsx:verify reported critical issues | fix or stop | fix round <n> | issues <short names> at commit <short hash>`.

Create the file only for the first bullet. When the run made no choice, write no file. The run writes no other file besides the fix groups of `tasks.md`, apart from what "The changes form" adds.

## The changes form

`/jois-code:run changes <name> ...` takes several OpenSpec changes through apply, verify and archive, one `feat/<name>` branch each, so the user reviews and opens the PRs after the run. The base is `main`, or `master` when there is no `main`. Each change follows "The change form" above, with its stages, fix rounds, archive in run mode and decision log, except where this section says otherwise. Say the advice of "Opus session" once for the whole run. The changes form pushes nothing and opens no PR.

### Rules of the changes form

- The rules of the change form apply.
- This command makes two kinds of commit itself: those of "Committing what a stage leaves uncommitted" and the work-in-progress commit of "A blocked change". Never use `git commit` for anything else.
- The only branches it creates are `feat/<name>` of the named changes.
- Never merge, rebase, reset or delete a branch.

### Finding the names

The word `changes` is required. When the first word after it is `--approved`, the user has already seen the run order: it is not a change name, and "The order question" asks nothing. Only `/jois-code:take-it-away` passes it. Take every other name after `changes`, and use a name typed twice once. When there is none, list the active changes with `openspec list` (or Glob `openspec/changes/*/tasks.md`, ignoring the `archive` folder), ask which ones to run with AskUserQuestion, and start nothing until the user answers.

Note the starting branch with `git branch --show-current`. When it is empty (detached HEAD), note the commit from `git rev-parse HEAD` instead. A start on `main`, `master` or a detached HEAD is accepted, because every commit of the run goes to a `feat/<name>` branch.

### Where each change stands

For each name, look at `feat/<name>` first, then the working tree, then the base. List a branch's folders with `git ls-tree --name-only <branch> openspec/changes/ openspec/changes/archive/`. An archived folder is `openspec/changes/archive/<date>-<name>/`. Take the first state that holds:

| What holds | State |
| --- | --- |
| The change is archived on the base | merged: done, with nothing to do and no branch |
| The change is archived on `feat/<name>` and the subject of its last commit (`git log -1 --format=%s feat/<name>`) does not say `wip` | done: no stage runs, and its dependents build on that branch |
| The change is archived on `feat/<name>` and its last commit is a `wip` commit | blocked: a `wip` commit never counts as done, so run no stage and say the user finishes the work on that branch with a commit of their own |
| `feat/<name>` holds the change folder | unfinished: continue from what that branch shows |
| There is no `feat/<name>` and `openspec/changes/<name>/` is in the working tree | new |

To read or validate an unfinished change whose branch is not the current one, run `git switch feat/<name>`, read, and switch back. This changes no file and no branch. When git refuses the switch, stop and show its output.

### Depends on lines

A line of a change's `proposal.md` that starts with `Depends on:` names, separated by commas, the changes it needs. A missing line or the value `none` means no dependency. A merged or done change is not ordered by its own line, so do not read it.

A dependency that is not among the named changes counts as met only when it is archived on the base. A named dependency is met once it is merged or done.

### Checks before the first stage

Run every check before the run changes anything. Stop, name the reason, create no branch and start no stage when any of these holds:

- A needed stage is not installed, as "Stages installed" of the change form says.
- A named change does not exist: no state of "Where each change stands" holds for it.
- A new or unfinished change fails `openspec validate <name> --strict`: show its output.
- A change depends on a change that is neither named nor archived on the base: name both.
- The `Depends on:` lines form a cycle: name the cycle.
- A change's unmerged dependencies cannot share one starting branch (see "Where a branch starts"): name them and say to add a `Depends on:` line between them.
- A branch `feat/<name>` exists and holds neither the change folder nor its archived folder.
- `git worktree list` shows `feat/<name>` checked out in another worktree.
- `git status --porcelain --untracked-files=all` shows an edit or an untracked file outside `openspec/changes/`: name each file.

A resumed run is the exception to the last check. When the current branch is `feat/<name>` of a named change, every uncommitted edit counts as that change's own and does not stop the run, and that change runs first. When a change it depends on is neither merged nor done, stop and name both.

### Run order

Run every change after the changes it depends on. Otherwise keep the order the user typed: take, again and again, the first typed name whose dependencies are all placed.

### Where a branch starts

- A change with no unmerged dependency starts from the base.
- A change with one unmerged dependency starts from `feat/<dependency>`.
- A change with several starts from the dependency branch that contains every other one.

A dependency branch contains another when its change depends on the other, directly or through another change. When both branches exist, it also contains the other when `git merge-base --is-ancestor feat/<other> feat/<dependency>` succeeds. Never stack a change on a change it does not depend on, and never merge dependency branches.

### The order question

Show the run order, then the branch and the starting point of each change. Show each pair of changes that have no dependency between them and hold delta specs for the same capability (`openspec/changes/<name>/specs/<capability>/spec.md`), and name the capability as a likely merge conflict.

With `--approved`, show the same facts, ask nothing and go on to the first change.

Otherwise ask one yes-or-no question with AskUserQuestion, and create no branch until the user says yes. When the user says no, change nothing and stop. Do not ask about the order again in this run.

### Preparing a branch

Do this for each change that runs, just before its first stage. A resumed change is already on its branch.

1. When `feat/<name>` does not exist, run `git switch -c feat/<name> <starting point>`.
2. When it exists, run `git switch feat/<name>` and reuse it. For each unmerged dependency, run `git merge-base --is-ancestor feat/<dependency> feat/<name>`. When one fails, the change is blocked: say to rebase `feat/<name>` onto that dependency branch.
3. When neither `openspec/changes/<name>/` nor its archived folder is in the working tree after the switch, run `git restore --source=<starting branch> --worktree -- openspec/changes/<name>`. This brings the change folder and none of the starting branch's commits. An untracked folder that is already there is left as it is.

When git refuses a switch or a restore, the change is blocked. Show the output and make no commit for it, because no stage ran.

### The loop over the changes

Take the changes in the run order. For each one:

1. When a change it depends on, directly or through another, is blocked or skipped, mark it skipped, name that change and go to the next.
2. When it is merged, done or blocked, start no stage and go to the next.
3. Prepare its branch.
4. Follow "The change loop" of the change form, from its step 1.
5. When it is archived, and archive's own files are committed, check `git status --porcelain --untracked-files=all`. A file that is not archive's own, other than other changes' folders, means the change is blocked at archive. Otherwise it is done.
6. Before you leave its branch, note what the summary needs, and read its `decisions.md`.

Inside the change loop, these differ from the change form:

- The fix rounds are counted for each change separately, so each change starts at zero.
- A verify result counts only for the change it checked.
- The base in the stage table and in `git log` is the starting point of the change's branch.
- "The final summary" is not printed for one change. The change is done, subject to step 5.
- A stop of the change form blocks this change and does not end the run, apart from "Stops that end the whole run".

A question a stage asks goes to the user, and it does not by itself block the change. Wait for the answer and let the stage go on.

### A blocked change

A change is blocked when a stop of the change form holds for it, or when files that are not archive's own are left uncommitted after its archive. Isolate it, so that none of its edits reach another branch. This is done even while checks fail.

1. List its uncommitted files with `git status --porcelain --untracked-files=all`. Its own are every file listed apart from other changes' folders, both active and archived. Its own change folder is one of them.
2. When there is none, make no commit and log nothing.
3. Append the choice to the change's `decisions.md`, in its archived folder when it is archived: `- run: <name> stopped at <stage> with uncommitted edits | wip commit or leave them | wip commit | the edits must not reach the next branch`.
4. Stage each file by explicit path with `git add -- <path> ...`. Never stage another change's folder, and never use `git add .` or `git add -A`.
5. Run `git commit -m "chore(<name>): wip, run stopped at <stage>"` on `feat/<name>`. The stage is `apply`, `verify` or `archive`.

Never push the commit. Then go on with the next change.

### Stops that end the whole run

No change could continue after one of these, so start no other change:

- Verify's output has no CRITICAL, WARNING or SUGGESTION labels that you can read. Isolate the current change first, then end the run.
- Archive asks for a confirmation word. Isolate the current change first, then say to reinstall with `Install-Toolkit.ps1` and run `/jois-init:opsx`, and end the run.
- The work-in-progress commit fails, for example because a hook refuses it. Show the output and end the run. Stay on `feat/<name>` and say so, because switching would carry the edits to another branch.

After any of these, print the summary, and list the changes that never started as not started.

### The summary

When no change is left, run `git switch <starting branch>`, or `git switch --detach <commit>` when the run started on a detached HEAD. Then print, for each named change:

- Its state: done, blocked (with the reason) or skipped (because of which change).
- Its branch and the starting point of the branch.
- Its commits, from `git log --oneline <starting point>..feat/<name>`. Point out a `wip` commit, so the user rewords or squashes it before a PR.
- The warnings and suggestions of its last verify in this run. When the run has none, for example after a rerun or a compaction, say verify output was not recorded.
- Its fix rounds, with their issues.
- Its logged decisions, the bullets of `decisions.md`.

Then give the order to open the PRs, dependencies first. The next steps are the user's: review each branch, then `/jois-git:write-pr`, run on the top branch of a stack. The run pushes nothing and opens no PR. Say in one line that the run command and the commit rule must be installed together, with `Install-Toolkit.ps1`, because an old copy of the commit rule refuses the work-in-progress commit.

To resume, run the same command again. The branches hold the state, so a done change is passed over and a blocked one is tried again.
