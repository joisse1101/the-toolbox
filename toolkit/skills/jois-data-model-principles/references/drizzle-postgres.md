# Drizzle on Postgres

Purpose: map the core rules in `SKILL.md` to Drizzle ORM table definitions for Postgres (`drizzle-orm/pg-core`). Read it when the tables are defined in Drizzle. The generated SQL follows `references/postgres.md`.

## Example

```ts
import { bigint, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const users = pgTable('users', {
  id: uuid('id').primaryKey().default(sql`uuidv7()`),
  email: text('email').notNull().unique(),
  created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const orders = pgTable(
  'orders',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    user_id: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    status: text('status').notNull(),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('orders_user_id_idx').on(table.user_id)],
);
```

## Rule by rule

- Time-zone timestamp: `timestamp('created_at', { withTimezone: true })`. Without `withTimezone`, Drizzle makes a plain `timestamp`, which the rules forbid.
- Identity key: `.generatedAlwaysAsIdentity()` on a `bigint`. For a UUIDv7 key, default to the database's `uuidv7()` (Postgres 18) as above.
- Foreign key: `.references(() => users.id, { onDelete: 'restrict' })`. Always state `onDelete`.
- Index on a foreign key: `index('orders_user_id_idx').on(table.user_id)` in the table's extra-config callback.
- Nullability: a Drizzle column allows NULL unless you add `.notNull()`, so add it to every column by default.

## What Drizzle lacks

- Drizzle has no built-in `CHECK` shorthand on a text column in every version. Add the `check()` constraint in the extra-config callback, using `sql`, for a fixed set of states.
- `.$onUpdate(() => new Date())` keeps `updated_at` current from the application only, not for writes made outside Drizzle.
- Do not use `pgEnum`. It creates a database `ENUM` type, which the core rules forbid. Use `text` with a `check()`, or a lookup table.
