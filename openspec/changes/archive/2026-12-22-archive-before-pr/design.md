# Design

## Context

Both PR commands are single markdown files that share several sections word for word, held equal by `toolkit/tests/test_pr_commands.py`. They already find the branch's slices (the "Sources of a bullet" section) and read the `tasks.md` of OpenSpec changes the commits touch. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:** catch pending archive work in the hand-run path, with as little new logic as possible.

**Non-Goals:** enforcing archive, archiving work from other branches, or changing what archive does.

## Decisions

### One shared section, one step in each command

A `## Unarchived work` section holds the rules and is identical in both files, with a test for equality. Each command's steps only say when to run it. Putting it in a separate file was rejected, because a command is installed as a single file.

- `write-pr`: after step 2 (Read), before grouping, so an archive commit can be grouped.
- `update-pr`: after step 4 (Read the PR's commits), before composing the body and before any restack.

### Finding pending work

For OpenSpec, use `git diff --name-only origin/<base>...HEAD` and take each `openspec/changes/<name>/` that still exists outside `archive/`.

For slices, reuse "Sources of a bullet": a result file whose commit is on the branch. A slice is pending when it has no `ARCHIVED.md`, or when the tested or reviewed commit in `ARCHIVED.md` differs from the one in `validation.md` or `review.md`. A `Review: not run` file is not compared.

Comparing the recorded commits was chosen over "code changed since the `Commit` of `ARCHIVED.md`". The latter would flag the first slice of a branch every time a second slice adds code.

### Ask with AskUserQuestion, once

One question lists all pending work, with "Archive first" (recommended) and "Go on without archiving". `AskUserQuestion` and `Skill` are added to `allowed-tools`, as `run.md` already has them.

### Start the existing stages, without run mode

Slices use `jois-code:archive` with `slice <backlog>/<slice>`. Changes use `openspec-archive-change`, or `opsx:archive` when only that is listed, with the change name. Neither gets the word `run`, so archive asks its own questions and the user sees its diffs.

### Start over after archiving

Archive moves `HEAD`, and on `main` it creates a feature branch first. Restarting from step 1 reads the new branch and commits, and needs no special case. A restart that still finds the same work pending stops rather than asking again.

### Require the archive commit

A project without the `jois-init:opsx` guidance may archive without committing. The command then checks `git status --short` for the paths archive wrote and stops if any are uncommitted, because they would be left out of the PR.

## Risks / Trade-offs

- [A built slice with no validation or review file is not found] → accepted; `apply` writes `review.md` when its review step ends.
- [Archive on `main` leaves the commits on local `main` as well as the new branch] → the command says so, and resets nothing.
- [Archiving from `update-pr` adds commits before a restack] → the restack rebases them with the rest.
