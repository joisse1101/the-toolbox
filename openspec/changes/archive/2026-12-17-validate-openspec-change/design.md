# Design

## Context

See proposal.md for the reason. `/jois-code:validate` is a markdown command: the main session builds the claims, `code-validator` agents (Haiku) test them in a throwaway git worktree, and a result file records the outcome. Steps 5 to 7 and 10 of the command (checkout, dispatch, report, clean-up) do not depend on where a claim came from, so a new form needs only a reader for its claims and rules for its result.

Three facts shape the approach. Archived changes of December in this repo hold 8 to 84 scenarios each, more than a typical slice. Many scenarios describe what a command says to the user, which no test run shows. And a change's folder is tracked by git, unlike a slice folder, so what is written there can become public.

## Goals / Non-Goals

**Goals:**

- Reuse the checkout, dispatch, verdict and clean-up steps as they are.
- Leave the slice and PR forms with the same behaviour.
- Give the later run command a file it can read to pick the next stage.

**Non-Goals:**

- Testing one scenario or one capability of a change. Add it when a full run proves too slow.
- Testing an archived change. Run validate before archive.
- OpenSpec stores outside the repo.
- Making `/opsx:apply` or `/opsx:archive` call validate, and teaching `/jois-git:write-pr` to read the new file. The follow-up changes cover both.

## Decisions

### Claims are read from the delta files

The command checks the change with `openspec validate <name> --strict`, then reads `openspec/changes/<name>/specs/**/spec.md` with `Read`. The strict check guarantees the headers are well formed, so reading them is safe. `openspec show --json --deltas-only` was considered, but it prints every scenario in one block of JSON and gains nothing over the files. The strict check plays the part that the stale check plays for a slice.

### Every scenario of a modified requirement is a claim

A modified requirement repeats its unchanged scenarios. Testing only the changed ones would be cheaper, but a change to a requirement is exactly what breaks its other scenarios. The cost is more claims per run.

### An instruction in a file is not proof of behaviour

For a scenario that only instructs Claude, the agent reads the file. A missing or contradicting instruction is a clear failure, so it is `not met` and can be fixed. A present instruction proves only that the words are there, so the claim is `could not test` with the line. Marking it `met` would make most toolkit changes look fully tested when nothing ran. The rule applies to the change form only, because a slice with any `could not test` claim is not validated and the same rule there would change which slices can be archived.

### Three values for `Validated:`

A plain yes or no forces a bad choice: "yes" hides untested claims, and "no" would stop every toolkit change. `partly` says what is true, and the later run command can go on from it while listing the claims for the user.

### The result file lives in the change's folder

`openspec/changes/<name>/validation.md` sits beside `tasks.md`, survives a closed session and moves with the folder when the change is archived. `.scratch/` was considered, but it is cleaned up. Because git tracks the folder, paths in the file are relative to the repo root, and validate never stages it.

### At most 15 claims for each agent

The existing limit of 7 user-interface claims stays. A limit of 15 for other claims is an assumption, not a measurement: `code-validator` has 40 turns, and one claim needs about one to three. The number is stated once in the command so that it is easy to change.

### Version numbers wait for the other branch

The branch `fix/check-playwright-in-ui-reviewer` plans to raise `code-validator` to 1.6.0. This change takes the next minor version above the one on its base when the task runs.

## Risks / Trade-offs

- [A change with 84 scenarios costs many agent runs] → Three agents at a time as today, 15 claims each, and the claim list is printed first so the user can stop the run.
- [Haiku misjudges whether an instruction contradicts a scenario] → The verdict must name the file and line, and the main session reads that line before it accepts a `not met`.
- [Most claims of a toolkit change end as `could not test`] → That is the honest result. Missing instructions still surface as `not met`, and the report lists the rest for the user.
- [The result file makes the working tree dirty before a commit] → The file is named in the report and left unstaged. The follow-up run change decides which commit carries it.
- [The change edits the same files as the other branch] → Only version lines and separate sections overlap, so a conflict is small and visible.

## Migration Plan

Nothing to migrate. The user reinstalls `jois-code` and `code-validator.md` together with `Install-Toolkit.ps1`. An old agent with the new command still works, because the brief also carries the rule for scenarios that only instruct Claude.
