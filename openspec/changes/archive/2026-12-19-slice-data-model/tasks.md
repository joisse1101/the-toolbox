# Tasks

## 1. Conventions

- [x] 1.1 In `viewer/shared/guidelines/diagram-conventions.md`, make these changes:
  - add `maxTables: 12` to the limits block (section 1);
  - accept `erDiagram` under `## Data model` (section 3);
  - add the `## Data model` section to the document layout (section 4), with:
    - the constraints table;
    - `None` with a reason;
    - the entity-to-table naming rule and the `Tables:` note;
    - stored entities with no fields;
    - the `` `table.column` `` references;
    - the query-step rule;
    - nullable comments;
    - table stubs;
    - pure join tables;
    - one-word types with precision in the comment.

  Also add a short worked example of a two-table slice, and say in section 10 that tasks refer to columns and do not restate them. Then run `node viewer/scripts/sync-skill-logic.ts` and verify the copy in `toolkit/skills/jois-story-plan/references/` is updated and `npm test` passes `viewer/test/skill-sync.test.ts`.

## 2. Slice checks

- [x] 2.1 Add `toolkit/skills/jois-story-plan/diagrams/er.js`, a pure reader for the allowed `erDiagram` subset. It reads entity blocks with types, columns, the `PK`/`FK`/`UK` keys and comments, plus relationship lines with their cardinality. Add the plural and singular helpers of design decision 4. Verify with a new `toolkit/tests/story/diagram-er.test.mjs` that covers a full table, a stub, a join table, a nullable comment, `}o--o{` links, and plurals and singulars including `-ies` and `-es`.
- [x] 2.2 In `diagrams/document.js`, map `## Data model` to a `data-model` kind that accepts one `erDiagram` block or `None` with a reason. In `diagrams/checks.js`, require the heading in its place, reject an ER block under another heading and any other block type under it, and apply `maxTables` from `diagrams/limits.js`. Verify with new cases in `toolkit/tests/story/diagram-checks.test.mjs` and `diagram-limits.test.mjs` for each scenario of the requirements Specification content, Mermaid diagram content rules and Slice size limit.
- [x] 2.3 In `diagrams/checks.js`, add the data-model checks:
  - table and column names;
  - nullable reasons;
  - a constraints row for every foreign key, with `ON DELETE` and an index;
  - no direct many-to-many link;
  - the entity-to-table mapping, with `Tables:` overrides;
  - stored entities with no fields;
  - column references in the document and in `tasks.md`;
  - query steps;
  - table stubs.

  Each problem names the heading, line, table or column. Verify with one test case per scenario of the diagram-conventions delta spec in `diagram-checks.test.mjs`, plus a passing case on a new relational fixture slice, `toolkit/tests/story/fixtures/accounts/slices/sign-in/` (two tables, one foreign key, one stub, one query step).
- [x] 2.4 Check that Mermaid's parser accepts the conventions' ER subset. In `toolkit/tests/story/parse-mermaid.test.mjs`, verify that the fixture's `erDiagram` parses and that a broken one is refused with its line.
- [x] 2.5 Add a new `## Data model` section to the mock fixture `toolkit/tests/story/fixtures/habits/slices/streaks/UC-streaks.md`, reading `None - the app keeps its data in browser local storage`. Verify the existing story tests still pass on it.

## 3. Format staleness

- [x] 3.1 In `toolkit/skills/jois-story-plan/read-diagrams.mjs`, make two changes:
  - mark a slice whose `UC-<slice>.md` has no `## Data model` heading as stale, printing `format: no "## Data model" section` in the one-slice read and `STALE (format)` in the list;
  - change no file because of it.

  Verify with new cases in `toolkit/tests/story/diagram-scripts.test.mjs` for format only, format plus a changed story, and the files unchanged after the read.
- [x] 3.2 Update the stale wording in `toolkit/commands/jois-code/apply.md`, `validate.md`, `archive.md` and `run.md`. Each stop on a `format:` line names the missing section and `jois-story-plan` for the redraw, as it names stories for the other reasons. Verify with `toolkit/tests/story/commands.test.mjs` (add an assertion that each file mentions the `format:` line) and `cd toolkit; python check_toolkit.py`.

## 4. Plan and verify skills

- [x] 4.1 Update `toolkit/skills/jois-story-plan/SKILL.md` and bump its version and date:
  - the "Stored data" paragraph draws `## Data model` with the ER diagram and the constraints table, and shows the tables at the checkpoint;
  - "Draft the slice" says tasks and the Implementation overview refer to `` `table.column` ``;
  - "Existing slices and stale ones" explains the `format` reason;
  - add a redraw-for-format paragraph: change only the data-model parts, ask each undecided point at the checkpoint, ask before a rename, and in repo mode read the schema and turn an accepted change into a migration task.

  Verify with `toolkit/tests/story/plan-skill.test.mjs` (add assertions for the format redraw and the `## Data model` instructions) and `cd toolkit; python check_toolkit.py`.
- [x] 4.2 Update `toolkit/skills/jois-story-verify/SKILL.md` and bump its version and date:
  - check 1 names the `format` reason as critical, owned by plan;
  - check 11 reads `## Data model` and reports only the judgement lines of design decision 9.

  Verify with the verify skill's tests under `toolkit/tests/story/` and `cd toolkit; python check_toolkit.py`.

## 5. Sample stages

- [x] 5.1 Add `## Data model` with `None - the app keeps its data in browser local storage` to each saved `toolkit/sample/story-to-code/stages/*/.plans/habits/slices/streaks/UC-streaks.md`, by hand and with no model call. Verify that `node --test toolkit/tests/story/sample-stages.test.mjs` passes and that no stage reports `format`.

## 6. Docs

- [x] 6.1 Docs task: make these edits:
  - modified `wiki/viewer/Story-Skills.md`: the jois-story-plan section names the `## Data model` section, the redraw for the `format` reason and its effect on the build; the jois-story-verify section's check list matches.
  - modified `wiki/viewer/architecture/Story-Skills-Internals.md`: the slice files and `read-diagrams.mjs` rows name the `format` stale reason and the ER reader.
  - modified `wiki/Story-To-Code.md`: the stale paragraph says a slice from before `## Data model` is also stale and is redrawn with `jois-story-plan`.

  Verify with `python scripts/check_docs.py`.

## 7. Whole change

- [x] 7.1 Run the project's test commands for the whole change and fix any failures they show. Verify with:
  - `cd viewer; npm test`;
  - `npm run lint`;
  - `npm run typecheck`;
  - `node --test <abs>/toolkit/tests/story/*.test.mjs`;
  - `cd toolkit; python check_toolkit.py; python -m pytest` (through the project's `.venv`).

## Workflow follow-up

- After merge, redraw the two planned slices of the real project that share `sessions`, with `jois-story-plan` in that project.
- Later change: apply builds the schema from `## Data model`, review compares a migration with it, and archive adds a data-model page to the wiki.
