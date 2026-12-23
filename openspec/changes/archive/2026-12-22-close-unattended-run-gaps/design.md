# Design

## Context

The stages are started with the Skill tool in the run's own session, so "apply commits" and "the run commits" are the same session acting. The commit comes from the project's apply guidance or from the global commit rule, and a project may have neither. `run.md` says the run never commits, apart from the `wip` commit.

Known from reading `run.md`, not from a run:

- The single-change form never looks for uncommitted files.
- If archive does not commit, the stage table finds an archived folder that no commit since the base touches, and stops with "archived elsewhere".

## Goals / Non-Goals

**Goals:**

- One rule for who commits, holding in any project.
- No permission prompt for the run's own writes.

**Non-Goals:**

- The slice form, whose stages commit in their own commands.
- Permission prompts raised by the stages or by the project's test commands.
- Any change to the guidance templates or the commit rule.

## Decisions

### The run commits what is left

A stage may commit as it likes, and the run then commits whatever of the stage's own files remains. Requiring the apply guidance was rejected, because it refuses projects that would otherwise work. Telling apply not to commit was rejected, because it contradicts the guidance and the commit rule.

The step runs when the loop rereads the change folder and is about to start verify, or has found the change archived on this run. Tying it to "before verify" instead of "after apply" also covers a rerun where every task is already ticked. It must also come before the stage table's archived rows, so that an uncommitted archive is not read as "archived elsewhere".

### Which files are whose

Before verify, the change's own files are every uncommitted file except other change folders, active and archived. This is the definition the `wip` commit already uses.

After archive, archive's own files are the change folder, its archived folder, and `openspec/specs/<capability>/spec.md` for each capability in the change's delta specs. The narrower list keeps the existing "blocked at archive" outcome for anything unexpected.

### Commit form

The command states the form itself, because the commit rule may be absent: one commit per concern, `type(scope): subject`, staged with `git add -- <path>` and committed with `git commit -m <message> -- <path>`. Naming the paths on `git commit` keeps files that were already staged out of the commit. No subject says `wip`, since a `wip` subject means blocked.

### The tree check in the single-change form

It copies the check of the changes form, including the exception for `feat/<name>`. Comparing `git status` before and after apply was rejected, because after a stop the earlier edits of the change would be in the "before" list and never committed.

### Permission patterns

Add `Write` and `Edit` for `**/openspec/changes/archive/*/decisions.md`. A `**` in place of the `*` was rejected, because it grants more than the run writes. `tasks.md` of an archived change is never edited, so it gets no pattern.

## Risks / Trade-offs

- [On `feat/<name>`, an unrelated edit counts as the change's own and is committed] → Accepted, as the changes form already does; the summary lists every commit.
- [A rerun after a stop on a branch with another name now stops] → The message names the files, and the user commits or moves them.
- [A test cannot show that a permission pattern matches] → A headless trial in a mock repo checks for permission denials.
- [A global copy of the command shadows the mock repo's copy] → Install the trial copy under a command name that no global copy has, so nothing under `~/.claude` changes.
