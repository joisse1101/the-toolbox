# Proposal

## Why

A slice that stores data has no single place for its tables today. The columns sit in a prose sentence of `## Implementation overview`, again as camelCase fields on the class diagram's entities, and again in a task's `Verify:` line, and nothing checks that the three agree. The prose also hides what it leaves out: a real slice planned with this flow names a foreign key with no `ON DELETE` behaviour, no index on it, no `created_at` or `updated_at`, and singular table names, all of which `jois-data-model-principles` forbids. That skill landed in PR #210, so the plan stage now has rules to draw to, but no structured place to draw them in and no check that reads them.

## What Changes

- A slice's `UC-<slice>.md` gains a `## Data model` section between `## Class diagram` and `## Sequence diagrams`. It holds one Mermaid `erDiagram` block (the physical tables in crow's-foot notation) and a constraints table (`| Table.column | References | On delete | Index | Source | Steps |`) for what the diagram cannot show. A slice that keeps no relational tables writes `None` with a short reason.
- The `## Data model` section becomes the only statement of a slice's tables. The class diagram's stored entities lose their column fields (they keep the stereotype, the aggregate and its rule note), `## Implementation overview` points to the section instead of listing columns, and tasks refer to columns by name.
- Prose, tasks and decisions refer to a table as `` `table` `` and to a column as `` `table.column` ``.
- A stored entity maps to a table by a naming rule: its name in snake_case, plural (`UserAccount` to `user_accounts`). An aggregate's rule note overrides it with `Tables: <name>`.
- The slice writer checks the section mechanically:
  - the diagram parses;
  - names are snake_case with plural tables;
  - every table has an `id` primary key, except a pure join table;
  - foreign keys are named `<singular_table>_id`;
  - every foreign key has a constraints row with an `ON DELETE` value and an index;
  - a direct many-to-many link is refused;
  - every stored entity has its table and every table its entity;
  - every backticked `table.column` reference names a real column;
  - every table and column named in a sequence step's SQL exists.
- A table limit joins the class limit in the conventions' limits block.
- A table that another slice owns is drawn as a stub: its `id` and only the columns this slice adds, with a `(see <slice>)` comment.
- **BREAKING**: a slice with no `## Data model` heading is reported STALE, with the reason `format`, next to the story reasons that exist today. Apply, validate, archive and run already refuse a stale slice, so an existing slice must be redrawn with `jois-story-plan` before it is built.
- `jois-story-plan` explains the format reason, and its redraw changes only the data-model parts of the slice. It asks at the design checkpoint what the old prose never decided, such as `ON DELETE`, a derived column or a rename.
- `jois-story-verify` check 11 reads the `## Data model` section against the data-model checklist instead of prose.

Out of scope, for a later change: apply building the schema from the ER diagram, review comparing a migration with it, and archive adding a data-model page to the wiki.

## Capabilities

### New Capabilities

None. The rules for the new section belong with the other slice rules in `diagram-conventions`.

### Modified Capabilities

- `diagram-conventions`:
  - the specification gains the `## Data model` section;
  - `erDiagram` becomes an accepted diagram type;
  - new rules cover the ER diagram, the constraints table, the entity-to-table naming rule, column references, the query check, the table stub and the table limit;
  - the class diagram's stored entities hold no column fields.
- `diagram-writer`: stale detection gains the `format` reason for a slice with no `## Data model` heading, and validation applies the data-model checks.
- `plan-stories-skill`:
  - plan draws stored data into the `## Data model` section;
  - it explains a format-stale slice;
  - its redraw of a format-stale slice changes only the data-model parts and asks the undecided points at the checkpoint.
- `verify-story-skill`: the data-model check reads the `## Data model` section.
- `story-to-code-sample`: the saved stages' slices carry a `## Data model` section, so the staleness check keeps passing without a new recording.

## Impact

Code and rules that change:

- `viewer/shared/guidelines/diagram-conventions.md` (the source of the generated copy in `toolkit/skills/jois-story-plan/references/`), sections 1 to 4 and 10.
- `toolkit/skills/jois-story-plan/diagrams/` (`checks.js`, `document.js`, `limits.js`, `source.js`, `tasks.js`) and `read-diagrams.mjs`: the new diagram type, the checks and the `format` stale reason.
- `toolkit/skills/jois-story-plan/SKILL.md` and `toolkit/skills/jois-story-verify/SKILL.md`.
- `toolkit/tests/story/`: new and updated tests, the mock slice `fixtures/habits/slices/streaks/UC-streaks.md`, and a fixture slice with relational tables.
- `toolkit/sample/story-to-code/stages/*/.plans/habits/slices/streaks/UC-streaks.md`: each saved slice gains `## Data model` with `None`, because the sample keeps its data in browser local storage.

Effect on users: every slice planned before this change reports STALE until it is redrawn, and its build stops until then.

Wiki pages:
- modified wiki/viewer/Story-Skills.md
- modified wiki/viewer/architecture/Story-Skills-Internals.md
- modified wiki/Story-To-Code.md
