# Tasks

The artboards named in design.md are on the canvas `toolbox-viewer-pages` of the git-ignored `designs.json` at the project root. Tests use mock data in a temp folder only.

## 1. Built stories on the server

- [ ] 1.1 Add `viewer/backend/storage/built-stories.ts` as D1 and D2 of design.md say: it reads the slice folders of one backlog in both places and returns the stories of the finished slices that no unfinished slice lists, and the finished slices it cannot read. Add `BuiltStoriesReply` to `viewer/shared/types.ts`. Add `viewer/test/backend/built-stories.test.ts` with one test for each scenario of "Planned and Built come from the freeze and the archived slices" that concerns a folder, plus a leftover folder with no slice file, a slice in both places, a missing `slices` folder and a damaged `source.json`. Verify: from `viewer/`, `node --test --import ./test/setup.ts test/backend/built-stories.test.ts` passes.
- [ ] 1.2 Add `GET /api/built-stories/<backlog>` to `viewer/backend/server.ts`, matched before the kinds. Add `viewer/test/backend/server-built-stories.test.ts` for the scenarios of "The viewer only reads slices": no slices, an unknown backlog, an unsafe name, a refused write that changes no file, and `/api/slices/files` still answering 404. Verify: from `viewer/`, `node --test --import ./test/setup.ts test/backend/server-built-stories.test.ts test/backend/server-files.test.ts` passes.
- [ ] 1.3 Docs task: modified wiki/contributing/viewer/architecture/Portal.md (the route, its reply and why slices are no kind), modified wiki/contributing/viewer/architecture/Data-Folder.md (the server reads whether `ARCHIVED.md` and `tasks.md` exist, and the text of `source.json`, and correct the lines that say `design-index.csv` is not a kind, because it is one). Verify: `python scripts/check_docs.py` passes.

## 2. Status logic

- [ ] 2.1 Replace `design-status.ts` in `viewer/frontend/src/tools/backlog/features/stories/` with `story-status.ts` as D3 and D4 say: the six statuses in order, their labels, sort ranks, tooltip content and `storyStatuses`. Update the comment in `viewer/shared/backlog/model.ts` that names the state "Not needed", then run `node viewer/scripts/sync-skill-logic.ts` so the skill copies match. Replace `viewer/test/frontend/design-status.test.ts` with `story-status.test.ts`, one test for each scenario of "Each story has one status", "Design statuses come from the design index" and "Status tooltip" that needs no page, plus the ID-and-title match and the unreadable index. Verify: from `viewer/`, `node --test --import ./test/setup.ts test/frontend/story-status.test.ts test/skill-sync.test.ts` passes.
- [ ] 2.2 In `story-table.ts`, add `status` to `Filter`, filter by it as D5 says, sort by the key `status` in place of `design`, and add the function that gives the button's text. Extend `viewer/test/frontend/story-table.test.ts` with the scenarios of "Filter by status", "Sort by status" and "Unknown status already ticked" that need no page. Verify: from `viewer/`, `node --test --import ./test/setup.ts test/frontend/story-table.test.ts` passes.

## 3. The Stories tab

- [ ] 3.1 Add the client call for the new route to `viewer/frontend/src/shared/api/files.ts` and a hook `useBuiltStories.ts` beside `useDesignIndex.ts`, with the same newest-request-wins rule. Give both hooks `loaded`. In `BacklogTool.tsx`, call it, add its `reload` to `refreshAll` and pass its answer to `StoriesTab`. Verify: from `viewer/`, `npm run typecheck` reports no error in the files of this task.
- [ ] 3.2 Show the Status column in `StoriesTable.tsx`, `storiesColumns.ts` and `backlog.css` with the icons, colours and sizes of D6 and D7, the present tooltip popover with its new content, and blank cells until both reads have answered. Artboards: `stories-table-design-states-*`, `stories-table-design-tooltip-*`, `stories-table-design-not-needed-tooltip-*`, `stories-table-planned-tooltip-*`. Verify: with the viewer serving a mock data folder under `.scratch/` that has a story in every status, each cell and tooltip reads as the spec says at 1440px and at 390px wide.
- [ ] 3.3 Add `StatusFilter.tsx` as D5 says and place it in `StoriesFilters.tsx`, with the clear button and the count covering it. Artboards: `stories-table-status-filter-open-*`, `stories-table-status-filtered-*`, `stories-table-no-match-*`. Verify: on the same mock data, each scenario of "Filter by status" and "Closing the status list" holds, by mouse and by keyboard.
- [ ] 3.4 Show the two read problems in `StoriesTab.tsx`: the longer `design-index.csv` message with the three disabled statuses, and the message for slices. Artboards: `stories-table-design-error-*`. Verify: on mock data with a damaged `design-index.csv` and then a damaged `source.json`, each scenario of "Design index that cannot be read" and "Slices that cannot be read" holds.
- [ ] 3.5 Docs task: modified wiki/user-guide/viewer/Viewer-Guide.md (the Status column, its six statuses with the old names once, the filter, the messages, and that Built follows the data folder the viewer serves), modified wiki/user-guide/Story-To-Code.md (the Status filter shows what to design, plan or build next), modified wiki/contributing/viewer/architecture/Portal.md (the module, hooks and filter that replace the design state, and the fixed-width Status column). Verify: `python scripts/check_docs.py` passes.

## 4. Final check

- [ ] 4.1 Run the project's test commands for the whole change and complete any fixes the failures need. Verify: from `viewer/`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` exit 0; `python check_toolkit.py` and `python -m pytest` in `toolkit/` and `node --test <abs>/toolkit/tests/story/*.test.mjs` exit 0; and `python scripts/check_docs.py` exits 0.

## Workflow follow-up

- The `ui-reviewer` agent can compare the built tab with the artboards once task 3.4 is done.
