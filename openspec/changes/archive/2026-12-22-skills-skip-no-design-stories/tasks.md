# Tasks

## 1. Shared logic and scripts

- [x] 1.1 In viewer/shared/skill-support/design-index.ts skip a `noDesign` story in `compareIndex` (changed and new) and add the optional stories argument to `checkCoverage`. Verify with tests in viewer/test/shared/design-index.test.ts (marked with rows, marked without rows, unmarked, missing still reported), run with `node --test viewer/test/shared/design-index.test.ts`.
- [x] 1.2 In both `check-design-index.mjs` copies pass the stories to `checkCoverage` and print the `skipped` line and `skipped` key; in `write-diagram.mjs` filter marked stories out of `resolveDesign`. Verify with tests in toolkit/tests/story/check-design-index.test.mjs and write-diagram-design.test.mjs, run with `node --test` on each.
- [x] 1.3 Run viewer/scripts/sync-skill-logic.ts and check that a second run leaves no diff.

## 2. Skills and guidelines

- [x] 2.1 Edit toolkit/skills/jois-story-design/SKILL.md and jois-story-plan/SKILL.md and the guidelines product-backlog.md, design-conventions.md and story-changes.md under viewer/shared/guidelines/. Verify with `cd toolkit; python check_toolkit.py` and the skill tests.
- [x] 2.2 Docs task: modified wiki pages that describe the design and plan skills. Verify with `python scripts/check_docs.py`.

## 3. Integration

- [x] 3.1 Run the checks of CLAUDE.md (typecheck, lint, npm test, the story and protect tests, toolkit tests) and the sample-stages test.
- [x] 3.2 Live check in the mock repo: the checker and the writer on a backlog with a marked story.
