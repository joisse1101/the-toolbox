# Proposal

## Why

The user's projects now hold relational databases: one SQLite store whose schema is written as `CREATE TABLE` text inside Python strings, and one Postgres store defined with Drizzle (a TypeScript library that defines tables in code). Claude has no shared set of data-model rules. It decides a schema during slice planning, before any schema file is open, so a rule scoped to file types would load too late. Schema files also have no fixed name or extension, so file patterns cannot find them. Mistakes such as money stored as a float, a missing foreign key or a copied column are cheap to fix in a plan and costly once data exists.

## What Changes

- Add a skill, `jois-data-model-principles`, as the single home of the database design rules:
  - a database-neutral core: one source of truth (third normal form), links by ID only, no derived columns, explicit foreign keys with `ON DELETE`, naming, primary keys, `NOT NULL` by default, an index on every foreign key, soft deletes with `deleted_at`, and no JSON used to dodge modelling
  - a section per dialect: Postgres, SQLite, and Drizzle for Postgres
  - two exceptions written into the rules: a value fixed at a moment in time, such as the price on an order line, belongs to its record, and a cache or read model rebuilt from elsewhere may hold derived and copied data when it says where the data comes from
  - a review checklist, one line per rule
- Add an agent, `data-model-reviewer`, on Sonnet with only `Read`, `Grep` and `Glob`. It preloads the skill, reads the schema it is pointed at, asks which kind of store it is looking at, and reports findings with a fix each. It never edits.
- Add a short rule with no `paths:` list, `jois-code-data-model.md`. It tells Claude, in any session, to load the skill before it designs or changes a schema and to dispatch the reviewer once the schema change is done. It loads at planning time and needs no setup.
- `jois-story-plan` loads the skill and draws the slice's data model to it whenever the slice adds or changes stored data.
- `jois-story-verify` checks the slice's data model against the skill's checklist and reports each breach as a warning.
- `/jois-code:review` gains a third, conditional part: when the diff touches a schema, it dispatches `data-model-reviewer` and prints its findings as their own part. `/jois-code:apply` already runs review and fixes what it finds, so apply gets the check with no change of its own.
- The last step of the work runs the skill, the rule and the reviewer live in a mock repo under `.scratch/`, built from committed fixtures, and fixes every bug the run finds before the final test run.

## Capabilities

### New Capabilities

- `toolkit-data-model-principles`: the data-model rules skill, its dialect sections, its two exceptions, its checklist, and the unscoped rule that points to it.
- `data-model-reviewer-agent`: the reviewer agent, its brief, its report, its tool limits, its model row and its fixtures.

### Modified Capabilities

- `plan-stories-skill`: plan loads the data-model skill and draws the data model to it when the slice adds or changes stored data.
- `verify-story-skill`: verify checks the slice's data model against the skill's checklist.
- `code-review-command`: review runs the data-model reviewer when the diff touches a schema and reports its findings as a third part.

## Impact

- New files: `toolkit/skills/jois-data-model-principles/` (with `references/` for the dialects), `toolkit/agents/data-model-reviewer.md`, `toolkit/rules/jois-code-data-model.md`, `toolkit/tests/test_data_model_reviewer.py`, `toolkit/tests/fixtures/data-model-reviewer/`.
- Changed files: `toolkit/skills/jois-story-plan/SKILL.md`, `toolkit/skills/jois-story-verify/SKILL.md`, `toolkit/commands/jois-code/review.md`, `toolkit/check_toolkit.py` (the unscoped-rule list), `toolkit/benchmark/model-choices.md` (the new agent's row).
- No new dependencies. The installer copies the new skill, rule and agent with no change, because it copies every item in those folders.
- Every always-on session gains one short rule, kept to a few lines so its cost per turn stays small.
- The two inspected projects are not changed and are not named in tracked files. The fixtures use made-up tables.

Wiki pages:
- modified wiki/toolkit/Toolkit-Guide.md
- modified wiki/toolkit/Rules.md
- modified wiki/toolkit/Command-Details.md
- modified wiki/Story-To-Code.md
