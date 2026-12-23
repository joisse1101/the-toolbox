# Proposal

## Why

`/jois-code:apply` ticks the test task after its review and commits the slice's tracked `tasks.md`. That commit changes no code, but it makes `validation.md` and `review.md` look out of date, so `/jois-code:run` validates twice and the PR leaves the review off. Git tracks `tasks.md` in a normal project, because `jois-story-plan` commits it, so this happens on ordinary runs.

Running `/jois-code:review` again does not help, because the command writes no `review.md`.

## What Changes

- A slice's result file (`validation.md` or `review.md`) stays current when the only later changes are the files that already don't count (`wiki/`, the root `CLAUDE.md`, the slice's `ARCHIVED.md` and `source.json`) or the slice's own `tasks.md`.
- `/jois-code:run` and `/jois-code:apply` use the same rule as archive and the PR commands. Today they require the recorded commit to equal the newest commit.
- `/jois-code:review slice <backlog>/<slice>` writes `review.md`, with 0 fix rounds and every open finding listed as not fixed.
- The stage order and the commits that apply makes stay as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `code-archive`: the slice's `tasks.md` no longer makes a validation or review out of date.
- `code-slice-run`: run uses the shared rule to decide whether to validate again.
- `toolkit-skills`: one rule for "current" result files, applied by apply, run, archive, write-pr and update-pr.
- `code-review-command`: a slice review records `review.md`.

## Impact

- Commands in `toolkit/commands/`: `jois-code/apply.md`, `jois-code/run.md`, `jois-code/archive.md`, `jois-code/review.md`, `jois-git/write-pr.md`, `jois-git/update-pr.md`.
- The file table: `viewer/shared/skill-support/plans-files.ts`, `viewer/shared/guidelines/plans-files.md` and the generated copies under `toolkit/skills/`.
- Tests under `toolkit/tests/`.
- Installed copies of the commands must be reinstalled to get the change.

Wiki pages:

- modified wiki/user-guide/Story-To-Code.md
- modified wiki/contributing/toolkit/Command-Details.md
