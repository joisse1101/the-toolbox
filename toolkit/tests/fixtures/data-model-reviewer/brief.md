# Brief for data-model-reviewer

This is the template for the trial of the `data-model-reviewer` agent in a scratch repo. Every name here is a mock. Review the two schemas below against the data-model checklist and report as your agent file says. Change no file.

## Schemas

### 1. SQLite store

- File: `mock-sqlite/store.py`
- Dialect: SQLite, written as SQL inside the Python string `SCHEMA`
- Kind of store: not stated here. The file's own comments say which tables are caches.

### 2. Drizzle schema

- File: `mock-drizzle/schema.ts`
- Dialect: Drizzle on Postgres
- Kind of store: system of record

Read only these two files.
