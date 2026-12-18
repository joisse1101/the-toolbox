# Proposal

## Why

`jois-story-plan` saves a bundled copy of each design artboard in `<backlog>/slices/<slice>/designs/`, but the folder is git-ignored, so a teammate who clones the repo or reviews the plan's PR never sees the design the slice was planned against. The design should travel with the plan through review and then disappear once the code exists. This reverses the choice of `save-design-in-issue` (PR #191), which put committing the copies out of scope.

## What Changes

- The `slices/<slice>/designs/` row of the files table changes from `local` to `committed` (it stays `removed by archive`). The printed `.gitignore` block re-includes the folder.
- Only clean bundled copies are committed. A copy that `bundle-artboard.mjs` flags (exit code 3, for example an unresolved claude.ai or `/_blob/` reference) is written as `<stem>.dc.html`, and a new ignore line `<data>/*/slices/*/designs/*.dc.html` keeps every `.dc.html` copy out of git, so no artifact link can leak.
- Plan's "Yes, commit" step also stages the slice's `designs/` files, and on a re-plan stages the deletion of a copy that `write-diagram.mjs` pruned.
- When git still ignores `designs/` because the project's `.gitignore` block is older, plan commits the three plan files as before, says the block is older and prints the line to add.
- Archive cleanup already deletes the folder and commits the deletion of tracked files, so its spec needs no change; the copies remain in git history after cleanup.
- The task-applier rule narrows to: never place an artboard file or a screenshot of one in the repo outside the slice's `designs/` folder.
- Validate's throwaway checkout now holds the copies, so it reads a copy there when the tested commit tracks it. It keeps the main-checkout path as a fallback for a copy the commit does not hold.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `plans-file-lifecycle`: the design folder is `committed` and removed by archive; the printed `.gitignore` block re-includes it and ignores `.dc.html` copies.
- `plan-stories-skill`: plan commits the clean design copies with the plan files, never a flagged or raw copy, and handles an older ignore block.
- `code-validation`: validate reads design copies inside the throwaway checkout instead of the main checkout.

## Impact

- Code: `viewer/shared/skill-support/plans-files.ts` (row and block), its guidelines copy `viewer/shared/guidelines/plans-files.md`, the generated `references/plans-files.md` copies (run `viewer/scripts/sync-skill-logic.ts`).
- Skills and agents: `toolkit/skills/jois-story-plan/SKILL.md` (copy step and commit step), `toolkit/commands/jois-code/validate.md`, `toolkit/agents/task-applier.md`.
- Tests: `toolkit/tests/story/plans-files-writers.test.mjs`, `toolkit/tests/story/sample-stages.test.mjs`, and the plans-files table tests under `viewer/test/`.
- Risk: copies stay in git history after cleanup, so a flagged copy must never be committed.

Wiki pages:
- modified `wiki/Story-To-Code.md`
- modified `wiki/viewer/architecture/Data-Folder.md`
- modified `wiki/viewer/Story-Skills.md`
