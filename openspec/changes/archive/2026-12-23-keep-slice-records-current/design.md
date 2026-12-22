# Design

## Context

A result file records the commit it was made at: `Tested commit:` in `validation.md` and `Reviewed commit:` in `review.md`. Six commands compare that commit with the newest one, in two different ways.

| Command | Today |
|---|---|
| `run` (next stage), `apply` (fix mode, next-command line) | the two commits must be equal |
| `archive`, `write-pr`, `update-pr` | later changes to `wiki/`, root `CLAUDE.md`, `ARCHIVED.md` and `source.json` don't count |

`validate` and `review` record commits but do not judge whether a record is current. The OpenSpec forms of `run` compare no recorded commit.

## Goals / Non-Goals

**Goals:**

- A commit that only ticks tasks makes no record out of date.
- Every command that judges a record gives the same answer.
- A slice review can refresh `review.md`.

**Non-Goals:**

- Changing the stage order or what apply commits.
- Recording a review of a PR number or of an OpenSpec change.
- Changing how `validate` builds its claims.

## Decisions

### Ignore `tasks.md` rather than reorder

The test task must follow the review, so that the tests cover the review's fixes, and its tick records the test result. So the tick commit always comes after the review.

- Committing the tick before the review is not possible for the reason above.
- Leaving the tick uncommitted keeps it out of the PR, and archive's check also sees uncommitted edits.
- Amending changes the commit ID anyway.
- Writing `review.md` after the tick fixes only the review record, not `validation.md`.

### Ignore the whole file, not only its ticks

A rule that ignores only tickboxes and `result:` lines would need every command to read the diff and judge each line. The whole-file rule is one path added to a list. Only the slice's own `tasks.md` is ignored, so another slice's file or an OpenSpec change's `tasks.md` still counts.

### Run and apply take the whole list

`run` and `apply` get the same ignore list as archive, not `tasks.md` alone, so two commands never disagree about one record. Each also requires the recorded commit to be an ancestor of the newest one (`git merge-base --is-ancestor`), and compares committed changes (`git diff --name-only <commit> HEAD`). `run` needs `git diff` added to its `allowed-tools`, and `apply` needs `git merge-base`.

Each command keeps the rule inline, because an installed command cannot rely on reading a shared file outside the project. A test checks that all of them name the same paths.

### The slice review writes `review.md`

The command writes the file in the format apply already uses, so archive and the PR commands need no new reader.

- It writes only for `slice <backlog>/<slice>`, and only when the static check ran, so a failed run never replaces a good record with `not run`.
- It writes nothing when tracked files outside the data folder have uncommitted edits, because the recorded commit would not be what was reviewed.
- `Fix rounds:` is 0, and each open finding or `not met` verdict goes under `## Known, not fixed` with the reason `open at this review`.
- When apply starts the review, apply still writes its own `review.md` afterwards and replaces this one.

Writing only when a user typed the command was rejected, because the command cannot reliably tell who started it.

## Risks / Trade-offs

- [A ticked task's `Satisfies:` line is edited by hand after validation, and the record still counts as current] → Accepted as unlikely. Archive still refuses an unticked task.
- [A standalone review replaces apply's record and loses its fix round count] → The new record lists what is open now, which is what the PR reviewer needs.
- [A project has old installed copies of some commands] → Reinstall all of `jois-code` and `jois-git` together.
