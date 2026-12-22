# Tasks

## 1. Story model and storage

- [x] 1.1 Add `noDesign: boolean` to `Story` (viewer/shared/types.ts) and the `No design` column to `COLUMNS`, read and write it in viewer/shared/backlog/model.ts (`Yes` only for a marked story, an older file gains the column, proposals files load). Verify with new tests in viewer/test/shared/model.test.ts for round trip, older file, unknown columns kept and proposals, run with `node --test viewer/test/shared/model.test.ts`.
- [x] 1.2 Regenerate the skill copies with `viewer/scripts/sync-skill-logic.ts` and update any test or sample data that lists the backlog headers. Verify the sync leaves a second run with no diff (`git status`) and `npm test` in viewer/ has no header failures.
- [x] 1.3 Docs task: modified wiki/contributing/viewer/architecture/Logic-Layer.md (the `No design` column next to `Frozen`, and `design-status.ts`). Verify with `python scripts/check_docs.py`.

## 2. Design state

- [x] 2.1 In design-status.ts add the `notNeeded` state: label "Not needed", rank after Designed, an entry for every marked story (mark wins, built without the index), and its tooltip ending "Next: plan the story with jois-story-plan." Verify with tests in viewer/test/frontend/design-status.test.ts for label, tooltip, sort rank, mark over rows, marked story with no rows and with an empty row list.
- [x] 2.2 In StoriesTable.tsx and backlog.css show the Not needed mark (icon, word, muted colour, tooltip, 240 px phone tooltip) and make the table scroll sideways on a phone, following the design files. Verify with `npm run build`, `npm run typecheck` and the checks in group 4.

## 3. Editor toggle

- [x] 3.1 Add the "No design needed" checkbox with its tooltip to StoryHeader.tsx, a handler prop on StoryForm.tsx, and the handler in EditorTab.tsx (`d.noDesign = on`); disabled on a frozen story with the saved value shown; wrap the header controls on a phone in backlog.css. Verify with `npm run typecheck` and `npm run lint` from viewer/, and the page check in group 4.
- [x] 3.2 Docs task: modified wiki/user-guide/viewer/Viewer-Guide.md (the checkbox, the fourth Design state, the sort order, the phone layout) and modified wiki/contributing/viewer/architecture/Portal.md (design-status.ts and the toggle). Verify with `python scripts/check_docs.py`.

## 4. Integration

- [x] 4.1 Start the viewer on the sample data, check each state of the design files in `.scratch/design-not-needed-design/` at 1440 px and 390 x 844 with the ui-reviewer agent, and fix what it finds. Verify by the agent's report.
- [x] 4.2 Run the project's own test commands for the whole change and complete any fixes the failures need. Verify with `npm run build`, `npm run typecheck`, `npm run lint` and `npm test` from viewer/, then `python scripts/check_docs.py`.
