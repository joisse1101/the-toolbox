# Postgres

Purpose: map the core rules in `SKILL.md` to Postgres types and syntax. Read it when the database is Postgres, in raw SQL or in a migration.

## Keys

Use `uuid` with a UUIDv7 default, or a `BIGINT` identity column. Postgres 18 has a built-in `uuidv7()` function, so it is the default for a UUID key there. Older versions need an extension or an application-made UUIDv7.

```sql
CREATE TABLE users (
  id         uuid PRIMARY KEY DEFAULT uuidv7(),
  email      text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE orders (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  status     text NOT NULL CHECK (status IN ('open', 'paid', 'shipped', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_user_id_idx ON orders (user_id);
```

Postgres does not index a foreign key column for you, so create each index by hand.

## Types

- Time: `timestamptz`, never `timestamp`. Postgres stores it in UTC and converts on display.
- Money and exact measures: `numeric(12, 2)` with stated precision, or `bigint` in cents. Never `real` or `double precision`.
- States: `text` with a `CHECK`. Do not use `CREATE TYPE ... AS ENUM`.
- Soft delete: `deleted_at timestamptz` that allows NULL.
- JSON: `jsonb`, only for an external payload with no fixed shape.

## Composite key on a join table

```sql
CREATE TABLE user_roles (
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  role_id bigint NOT NULL REFERENCES roles (id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, role_id)
);
CREATE INDEX user_roles_role_id_idx ON user_roles (role_id);
```

The primary key already indexes `user_id` first, so only `role_id` needs its own index.

## What Postgres lacks

Postgres has no updated-at maintenance of its own. Keep `updated_at` current in the application or with a trigger. It also does not index foreign keys, as noted above.
