# SQLite

Purpose: map the core rules in `SKILL.md` to SQLite types and syntax, and say what SQLite lacks. Read it when the database is SQLite.

## What SQLite lacks, and the rule to use instead

- **No time-zone type.** Store UTC time as ISO-8601 text ending in `Z`, such as `2026-12-18T09:30:00Z`. Text in this form sorts in time order.
- **Foreign keys are off by default.** Run `PRAGMA foreign_keys = ON` on every connection, because the setting does not persist. Without it, `REFERENCES` is only decoration.
- **No real decimal type.** Store money as an `INTEGER` in the smallest unit (cents). Do not use `REAL`, and do not rely on `NUMERIC`, which SQLite may store as a float.
- **Loose typing.** A column accepts any value unless the table is `STRICT`. Declare tables `STRICT` so the types are enforced.
- **No `ENUM` type.** Use `TEXT` with a `CHECK`, which also fits the core rule.
- **No identity keyword.** An `INTEGER PRIMARY KEY` column is the identity key. It fills itself when left out of an insert.

## Example

```sql
PRAGMA foreign_keys = ON;

CREATE TABLE users (
  id         INTEGER PRIMARY KEY,
  email      TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
) STRICT;

CREATE TABLE orders (
  id          INTEGER PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  status      TEXT NOT NULL CHECK (status IN ('open', 'paid', 'shipped', 'cancelled')),
  total_cents INTEGER NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
) STRICT;
CREATE INDEX orders_user_id_idx ON orders (user_id);
```

Here `total_cents` is a point-in-time value only if it is fixed when the order is placed. Otherwise it is a derived column and breaks the core rules unless the user asked for it.

## Other notes

- SQLite does not index a foreign key column, so create each index by hand.
- A soft delete is a nullable `deleted_at TEXT` holding the same ISO-8601 UTC form.
- Keep `updated_at` current in the application or with a trigger.
- A UUID key is allowed, stored as `TEXT` (or `BLOB`); generate the UUIDv7 in the application, because SQLite has no function for it.
