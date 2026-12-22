# Design

## Context

The commit rule (`toolkit/rules/jois-git-commit-hygiene.md`) holds the confirmation-word steps once. The commands that commit point at it, and three of them carry their own exception: `/jois-code:apply`, `/jois-code:archive` and a run's `opsx:archive` commit without the word, but only on a branch other than `main` or `master`. On a protected branch each of them falls back to the word. The `opsx` apply and archive guidance is written from template files in `toolkit/skills/jois-init-docs-templates/opsx/` into each project's `openspec/config.yaml` by `/jois-init:opsx`, and this repo's own `config.yaml` must hold the same text. See proposal.md for why the word goes.

## Goals / Non-Goals

**Goals:**

- One commit path for every flow: commit a finished, checked concern without asking.
- The rule stays the one source of the commit steps. Commands keep pointing at it and stop restating the word.
- Every gate on an action that leaves the machine stays as it is.

**Non-Goals:**

- Branch handling of `/jois-code:run`. Its branch check before the first stage stays. One branch per change belongs to the next change, `run-several-changes`.
- Any change to `write-pr`, `update-pr`, `land`, `triage`, `write-issue` or `write-release`.
- Reinstalling the global toolkit copies. That writes to `~/.claude` and is the user's step.

## Decisions

### The word moves to the push, not to a new list of trusted commands

The rule drops "Never commit on your own" and the "Apply flows" section and states one behaviour for every commit. The alternative was to add the new commands to the exception list. It was rejected because every flow would then end up on the list, and a list that names everything only hides the rule.

### A protected branch gets a feature branch, not a stop

On `main`, `master`, a detached HEAD or an unreadable branch name, Claude creates `<type>/<kebab-subject>` from the current commit with `git switch -c` and commits there. Commands name the branch after their unit of work: apply and archive after the slice or change, plan after the slice, and stage after its first concern. When the name exists, a number is added rather than switching to the existing branch, because that branch may hold unrelated work.

Two alternatives were rejected. Stopping keeps a pause that unattended runs cannot answer. Committing on `main` is local, but it makes the later PR awkward to cut. The stop with nothing committed stays for the doubtful cases, such as foreign changes in the tree, because those are about what goes into a commit, not about asking.

### Pushed history is never rewritten

A commit that `git branch -r --contains` lists is never amended, rebased or reset. Fixing such a commit would need a force-push, which only `/jois-git:land` may do under its range-diff check. Local commits may be amended. `/jois-git:stage` keeps its own stricter "never `--amend`" limit, because it only adds commits.

### Each commit is printed

After each commit Claude prints the short hash and the message, and the branch when it created one. The user reviews the work in bulk before the push, and `write-pr` lists the commits again at that point.

### Archive's run mode shrinks to its two answers

Run mode no longer changes how archive commits, because every archive commits the same way. It still answers which change, and syncs the specs without asking. Both answers are logged in `decisions.md` as before. A manual `/opsx:archive` still asks the user about syncing.

### Plan commits at the freeze

Plan commits its files once the slice is frozen, which is already the plan's last write. It still leaves `user-stories.csv` to the user, because that is the portal's file and may hold edits unrelated to the slice.

## Risks / Trade-offs

- [A commit the user would have stopped lands on the branch] → Every commit is printed with its hash. The user can `git reset` or revert before pushing, and the push still waits for the word.
- [An old global copy of the rule or a command still asks for the word] → That is stricter and harmless. The final summary of each changed command says to reinstall the rule and the commands together.
- [Old guidance blocks in a project's `config.yaml` still ask for the word at archive] → Running `/jois-init:opsx` again rewrites them. `/jois-code:run` already treats a word request from archive as a stop that names this cause.
- [Claude Code's own default is to commit only when asked] → The user's rule is their standing instruction, so it takes precedence. Auto mode may still refuse a commit, which then shows as a refused tool call.
- [A branch is created when the user meant to work on `main`] → The new branch is named in the output, and `git switch main` plus a fast-forward merge undoes it.

## Migration Plan

1. Merge this change.
2. The user reinstalls the rule and the changed commands with `Install-Toolkit.ps1`.
3. In each project that uses the `opsx` blocks, the user runs `/jois-init:opsx` again.

Rollback is a revert of the merge followed by the same reinstall.
