# Tasks

## 1. The Not started tooltip

- [ ] 1.1 In `viewer/frontend/src/tools/backlog/features/stories/story-status.ts` change the next step of `notStarted` to design with `jois-story-design`, or tick "No design needed" when the story has no screens. Verify: the Not started case of `viewer/test/frontend/story-status.test.ts` asserts the new text, and fails without the change.
- [ ] 1.2 Docs task: modified wiki/user-guide/viewer/Viewer-Guide.md (the next step of Not started in the Status table). Verify: `python scripts/check_docs.py` passes.

## 2. The session status report

- [ ] 2.1 In `toolkit/skills/jois-session-status/read-status.mjs` load `designStates` from the plan skill and count a story as designed only when its state is complete or no design needed. Verify: a case in `toolkit/tests/story/session-status-cli.test.mjs` with a complete, a gapped, a changed and an undesigned story asserts the count, and fails without the change.
- [ ] 2.2 In `status-rows.mjs` word the count as "have a finished design or need none", and set the version of `SKILL.md` to 1.0.1. Verify: `session-status-rows.test.mjs` asserts the wording.
- [ ] 2.3 Docs task: modified wiki/user-guide/toolkit/Toolkit-Guide.md (what the planning table counts as designed). Verify: `python scripts/check_docs.py` passes.
- [ ] 2.4 Run the project's own tests for the whole change and fix any failure. Verify: `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` from `viewer/`, `python check_toolkit.py` and `python -m pytest` from `toolkit/`, `node --test` over `toolkit/tests/story/*.test.mjs`, and `python scripts/check_docs.py` all exit 0.
