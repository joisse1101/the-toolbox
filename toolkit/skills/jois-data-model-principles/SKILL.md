---
name: jois-data-model-principles
description: Rules for a relational data model. Use when designing, changing or reviewing a database schema, a table, a migration or an ORM table definition (such as a Drizzle schema), including SQL held in a string inside code. Covers Postgres, SQLite and Drizzle on Postgres. Do not use for a non-relational store such as a key-value or document store, or for query tuning with no schema change.
metadata:
  version: "1.0.1"
  last_updated: "2026-12-18"
---
# Data model principles

Purpose: keep a relational schema clean, so that every fact lives in one place and the database itself rejects bad data. Apply the rules while designing or changing a schema, then run the checklist at the end.

The core rules below hold for any relational database. A dialect (one database's own types and syntax) has a reference file, listed under "Dialect references".

## Step 1: decide the kind of store

There are two kinds of store, and the rules differ.

- A **system of record** holds the real data. Nothing else can rebuild it. All the core rules apply.
- A **cache or read model** is rebuilt from another source, such as files, an API or another database. It may hold derived and copied columns, and it may use external IDs as keys, so long as a comment or the docs name the source it is rebuilt from. Its ID columns need no foreign key and no index of their own, because the cache is dropped and rebuilt in bulk and a constraint would only block that rebuild: index a cache column only because the cache is queried by it.

When a table looks like a cache but nothing names its source, ask which kind it is before judging it. For example, a table rebuilt on every start from files may keep a derived `message_count`, once its source is named.

## Core rules

### One source of truth

Keep the schema in third normal form at least: every fact lives in one canonical table, and a column depends on its own table's key only. Never copy a column from one table into another. An `orders` table that has `user_id` must not also hold `user_email`, because the two can drift apart.

Store no derived or cached column, such as an order total or a row count, unless the user explicitly asks for one. Compute it or join for it at query time.

### Links by ID only

Link tables only through primary and foreign key IDs. Never link through business data that can change, such as an email, a username or a slug. An `invoices` table joined to `users` on `users.email` breaks this rule: the link snaps when the email changes.

### Integrity

Every relational ID gets an explicit foreign key constraint (`REFERENCES`) with an explicit `ON DELETE` behaviour: `RESTRICT`, `CASCADE` or `SET NULL`. Choose it on purpose, because the default silently differs between databases. Index every foreign key column explicitly, because most databases do not do it for you and joins and deletes slow down without it.

Declare a column `NOT NULL` unless the business has a reason for an unknown or absent value. A nullable column needs that reason.

### Structure inside a column

Do not use JSON as a dumping ground for fields you could model as columns. Use a JSON column only for an external payload with no fixed shape, such as the body of a webhook log.

## Naming and keys

- Use `snake_case` for every name.
- Name tables in the plural (`users`, `order_items`) and columns in the singular (`email`, `unit_price`).
- Give every table a surrogate primary key named `id`: a UUIDv7 or a `BIGINT` identity column. A surrogate key is an ID with no business meaning.
- Use a composite primary key only on a pure join table, one that holds only the two IDs it links, such as `user_roles` with `user_id` and `role_id`.
- Name a foreign key `<singular_table>_id`, such as `user_id` in `orders`.

## Time and money

Store every timestamp in UTC, with a time-zone-aware type. Put `created_at` and `updated_at` on every core table.

Never store money or any exact measure as `REAL`, `FLOAT` or `DOUBLE`, because binary floats cannot hold 0.10 exactly. Use an exact decimal with stated precision, such as `NUMERIC(12, 2)`, or an integer in the smallest unit, such as cents in a `BIGINT`. A column `cost REAL` is a breach; `cost_cents BIGINT` or `cost NUMERIC(12, 2)` is the fix.

## States and soft deletes

Never create a database `ENUM` type, because adding, renaming or removing a value is hard to migrate. For a fixed set of states, use a `TEXT` column with a `CHECK` constraint. For a set that changes at run time, use a lookup table and a foreign key to it.

Do not add soft deletes unless audit or recovery needs them. When they are needed, use a nullable `deleted_at` timestamp, never an `is_deleted` flag, because the timestamp also says when the row was deleted.

## Exceptions

### Point-in-time values

A value fixed at a moment in time is its own data and not a copied column. The `unit_price` on an `order_items` row is the price the customer paid, so it stays right when `products.price` changes. An address on a shipped parcel is the same kind of fact. Before calling a copied-looking value a breach, ask whether it is such a fact.

### Caches and read models

A cache may break the one-source, no-derived-column, foreign-key and foreign-key-index rules, as Step 1 says, if it names its source.

### The user's request wins

An explicit request from the user, or the project's own `CLAUDE.md`, wins over any rule here. Do what was asked, and say which rule you set aside and why. For example, if the user asks to store an order total on `orders`, store it and say that this sets aside the no-derived-columns rule.

## Dialect references

Read the file that matches the project's database before writing any DDL (the `CREATE TABLE` statements) or ORM table code.

| File | Read it when |
| --- | --- |
| `references/postgres.md` | The database is Postgres, in raw SQL or in a migration. |
| `references/sqlite.md` | The database is SQLite. It lacks a time-zone type, a real decimal and default foreign key checks. |
| `references/drizzle-postgres.md` | The tables are defined with Drizzle on Postgres. |

When the project uses a database with no reference file, apply the core rules only, and tell the user that no dialect section covers it.

## Review checklist

Each line can be answered from the schema text alone.

- [ ] Is the schema a system of record or a cache? If a cache, does a comment or the docs name its source?
- [ ] Does each fact live in one table, with no column copied from another table (for example `user_email` on `orders`)?
- [ ] Is a copied-looking value really a point-in-time fact, such as an order-line price?
- [ ] Are tables linked by ID only, never by an email, username or slug?
- [ ] Is there no derived or cached column that the user did not ask for?
- [ ] Does every relational ID of a system-of-record table have a `REFERENCES` constraint with an explicit `ON DELETE`?
- [ ] Is every foreign key column of a system-of-record table indexed?
- [ ] Is every column `NOT NULL` unless a business reason allows an absent value?
- [ ] Are names `snake_case`, tables plural and columns singular?
- [ ] Does every table have an `id` primary key, with a composite key only on a pure join table?
- [ ] Is every foreign key named `<singular_table>_id`?
- [ ] Are timestamps UTC and time-zone aware, with `created_at` and `updated_at` on every core table?
- [ ] Is money an exact decimal or an integer in the smallest unit, never a float?
- [ ] Are states a `TEXT` column with a `CHECK` or a lookup table, with no `ENUM` type?
- [ ] Is JSON used only for an external payload with no fixed shape?
- [ ] Do soft deletes use a nullable `deleted_at`, and only where audit or recovery needs them?
- [ ] If a rule was set aside at the user's request, was it named with the reason?
