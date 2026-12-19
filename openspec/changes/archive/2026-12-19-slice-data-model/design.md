# Design

## Context

See proposal.md (Why) for the problem. The current state that shapes the approach:

- **The checks only know two diagram types.** The slice checks live in `toolkit/skills/jois-story-plan/diagrams/`. `document.js` maps a heading to a diagram kind, `class` or `sequence`, and `checks.js` rejects any block that is not a `classDiagram` or a `sequenceDiagram`.
- **The checks are pure.** They read text and return problems. Whether a block is valid Mermaid is judged separately, by `parse-mermaid.mjs`, which loads Mermaid under jsdom.
- **Staleness is about stories only.** `diagrams/source.js` compares story hashes in `source.json` with the backlog, and `read-diagrams.mjs` prints `STALE` and the `changed:`, `missing:` and `new:` lines.
- **The consumers key on the word.** Apply, validate, archive and run stop on `STALE`, then name the stories. Verify's check 1 treats a stale slice as critical.
- **The conventions file is generated.** `toolkit/skills/jois-story-plan/references/diagram-conventions.md` is a copy. `viewer/scripts/sync-skill-logic.ts` writes it from `viewer/shared/guidelines/diagram-conventions.md`, and the limits block in that file is what `diagrams/limits.js` reads.
- **The sample keeps no relational tables.** The saved stages hold one slice, `streaks`, whose app keeps data in browser local storage.

## Goals / Non-Goals

**Goals:**
- **Mechanical rules go to the writer.** Every rule a machine can judge from the text is checked by the writer, every time, so verify and the reviewer agent spend their effort on judgement calls.
- **Old slices stay readable.** An old slice can still be read, listed and redrawn. Only its build is blocked.

**Non-Goals:**
- **No ER diagram from the code.** Plan in repo mode reads the code, as it does today, and draws the diagram itself; no tool builds it.
- **No later-stage changes.** Apply, review and archive gain no data-model behaviour in this change. The only edit to apply, validate, archive and run is the wording of their stale message.
- **No automatic migration of old slices.** Neither the read script nor the writer adds `## Data model` to a slice on its own.

## Decisions

### 1. One Mermaid `erDiagram` under its own heading, plus a constraints table

`## Data model` sits between `## Class diagram` and `## Sequence diagrams`, so the two structural views are read together. Mermaid draws crow's foot natively in GitHub and the VS Code preview, and the writer already runs Mermaid's parser, so no new dependency is needed.

The diagram cannot express `ON DELETE`, an index or a `CHECK`, so a table carries them: `| Table.column | References | On delete | Index | Source | Steps |`. `Source` and `Steps` follow the other design tables, so a constraint links back to a decision and forward to the steps that rely on it.

Alternatives considered:
- **A separate `.sql` or `.dbml` file in the slice folder.** Rejected, because the conventions keep a slice to one document.
- **A columns table with no diagram.** It is as rigorous but gives no picture.

### 2. Our own small reader for the ER text, not Mermaid's internal model

The checks need structured data: tables, columns, keys, comments and relationships. Mermaid's parser already validates the syntax. A small pure reader in `diagrams/er.js` reads the subset the conventions allow:

- an entity block, `name { type column PK|FK|UK "comment" }`;
- a relationship line, `a ||--o{ b : "label"`.

This keeps the checks pure and DOM-free, as they are now.

Rejected alternative: reading Mermaid's internal `db` after a parse. It ties the checks to Mermaid internals that change between versions, and it needs jsdom in every check.

### 3. The physical model lives only in `## Data model`

The class diagram's stored entities keep their stereotype, aggregate and rule note, and lose their fields. The Implementation overview and the tasks refer to columns instead of listing them. Three copies are what let the two existing slices hide their gaps, so the change removes the copies rather than adding a fourth.

### 4. Pattern rules, with the `Tables:` note as the one escape hatch

Pluralising and singularising use simple English rules: `y` becomes `ies`; `s`, `x`, `ch` and `sh` add `es`; anything else adds `s`. The reverse rules strip them. The same rules serve three checks:

- the default entity-to-table name;
- the plural check, where a table's last word ends in `s`;
- the foreign-key name check, where a column ends in `<singular>_id` (a role prefix such as `manager_` is allowed, for self-references).

An irregular plural, such as `people`, is named in the aggregate's rule note as `Tables: people`. A name listed there is exempt from the plural check, and its singular comes from the entity name. One override covers all three checks, so no dictionary of irregular words is needed.

### 5. Detecting stubs, join tables and nullable columns from comments and keys

- **A stub** is a table whose `id` comment holds `(see <slice>)`.
- **A pure join table** has no `id`, exactly two columns, and both are `PK` and `FK`.
- **A nullable column** has a comment that starts with `nullable:`, because Mermaid's ER syntax has no `NOT NULL` marker. Everything else is `NOT NULL`.

These all use syntax Mermaid already parses and draws, so a reader on GitHub sees the same facts the writer checks.

### 6. Narrow column-reference and query checks

A column reference is checked only when the backticked `name.column` starts with a known table, so file names such as `routes.ts` are never flagged. The query check reads only steps that start with `SELECT`, `INSERT`, `UPDATE` or `DELETE` in capitals, and matches its keywords in capitals only, so prose like "restores one from its cache" is never read as SQL. `WHERE` clauses are not checked, because the steps write them in prose ("WHERE token_hash matches").

The trade-off: a misspelled table name in a backtick reference escapes the check. The query check catches the common case, a wrong table in SQL.

### 7. The `format` reason is computed from the document, in the read script

`read-diagrams.mjs` already reads `UC-<slice>.md` for a one-slice read. It adds `format: no "## Data model" section` when the heading is missing, and folds that into `stale`, so the `STALE` word and every consumer's stop stay unchanged.

The list view (`read-diagrams.mjs <backlog>`) reads each document's headings too, so the list shows `STALE (format)`. `source.js` stays story-only, because format is a property of the document and not of `source.json`.

The consumers that name stories when they stop need only new wording for the `format:` line: apply, validate, archive and run, plus verify's check 1.

### 8. A table limit beside the class limit

`maxTables: 12` joins `maxClasses` in the limits block. Stubs count, because they take space in the picture. The number matches the class limit and is a value of the conventions, as the spec requires, so it can be tuned without code.

### 9. Verify keeps only the judgement lines of the checklist

Once the writer checks names, keys, foreign-key rows, indexes, `ON DELETE` and nullable reasons, verify's check 11 reports only what needs judgement:

- one source of truth and copied columns;
- derived columns;
- point-in-time values;
- `created_at` and `updated_at` on core tables;
- the kind of store;
- whether a nullable reason holds up.

It stays a warning, as today.

### 10. Hand-edit the saved sample stages

Each saved `UC-streaks.md` gains `## Data model` with `None - the app keeps its data in browser local storage`. This is a format migration of saved files, not a new recording, so it costs no model tokens.

The mock fixture `toolkit/tests/story/fixtures/habits/slices/streaks/UC-streaks.md` gets the same edit. A new fixture slice with relational tables (two tables, a foreign key, a stub and a query step) gives the new checks a passing case to test against.

## Risks / Trade-offs

- **[Every existing slice stops building until redrawn]** → This is intended (the format flag). The plan skill's redraw changes only the data-model parts and keeps the ticks of unchanged criteria, so a redraw is a short run. The proposal marks it **BREAKING**, and the stale message names the fix.
- **[Mermaid ER syntax limits]** Types cannot hold spaces or parentheses (`numeric(12,2)`), and comments must be quoted → The conventions say to write a type as one word, such as `numeric`, and to put its precision in the comment. The parser rejects the rest before the user sees it.
- **[The pluralising rules are naive]** → An irregular word fails loudly and names the `Tables:` escape, so it never fails silently.
- **[The query check reads prose-like SQL]** A step may name a table in a form the reader does not expect → The check only reports names after the capitalised keywords. When it reports a false problem, the conventions tell the planner to write the step's SQL with the exact table name, which also makes the step clearer.
- **[A slice already built under the old names]** → Plan's redraw asks before renaming (plan-stories-skill delta). An accepted rename becomes a migration task, never a silent change.

## Migration Plan

1. Land the conventions, checks and skill changes together, so no released state has a writer that demands a section the skill does not draw.
2. Hand-edit the sample stages and the fixture in the same change, so `sample-stages.test.mjs` stays green.
3. After release, each project redraws its existing slices with `jois-story-plan` when it next builds them. The first real case is a project with two planned slices that share a `sessions` table, and the user redraws them in that project.

Rollback: reverting the change restores the old checks. A slice written with `## Data model` would then fail the old writer, because a `mermaid` block sits under an unknown heading, so a rollback also means removing the section from slices written after the release.
