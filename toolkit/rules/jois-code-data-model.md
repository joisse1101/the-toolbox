---
metadata:
  version: "1.0.2"
  last_updated: "2026-12-18"
---
# Data model

Applies whenever you design or change a database schema, in any file: a `.sql` file, a migration, an ORM table definition, or `CREATE TABLE` text inside a string in code.

## Before the schema

- Load the `jois-data-model-principles` skill before you write or edit the schema, whatever file holds it and whatever the file is called.
- Follow its dialect reference for the project's database.

## After the schema

- When the schema change is done, dispatch the `data-model-reviewer` agent to review it.
- Run it in the foreground, with `run_in_background: false`, and wait for its report. Decide on each finding before you call the change done.
