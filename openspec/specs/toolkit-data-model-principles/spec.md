# toolkit-data-model-principles Specification

## Purpose

Gives Claude one set of relational data-model rules, with a section per supported dialect and a review checklist, and makes sure Claude loads them before it designs or changes a database schema, in planning and in ordinary coding.

## Requirements

### Requirement: Skill file and frontmatter
The toolkit SHALL ship the skill as `toolkit/skills/jois-data-model-principles/SKILL.md`. Its `name` SHALL equal the folder name, and it SHALL declare `metadata.version` (semver) and `metadata.last_updated` (a date). Its `description` SHALL name designing, changing or reviewing a database schema, a table, a migration or an ORM table definition as the trigger, and SHALL name a non-relational store, such as a key-value or document store, as out of scope.

#### Scenario: Frontmatter is complete
- **WHEN** `check_toolkit.py` reads the skill
- **THEN** it SHALL find `name`, `description`, `metadata.version` and `metadata.last_updated` and report no problem

#### Scenario: Description names the trigger
- **WHEN** the skill's description is read
- **THEN** it SHALL name schema design, migrations and ORM table definitions

### Requirement: Core rules are database-neutral
`SKILL.md` SHALL hold the core rules in words that hold for any relational database: one canonical table per fact (third normal form at least), links between tables by ID only, no derived or copied columns, an explicit foreign key with explicit `ON DELETE` behaviour on every relational ID, an index on every foreign key column, `NOT NULL` by default, and JSON only for payloads with no fixed shape.

#### Scenario: A copied column breaks the core
- **WHEN** a schema stores `user_email` on an `orders` table that already has `user_id`
- **THEN** the core rules SHALL name it a breach of one source of truth

#### Scenario: A join on an email breaks the core
- **WHEN** a table links to `users` through an email column
- **THEN** the core rules SHALL name it a breach of links by ID only

### Requirement: Naming and keys
The skill SHALL require `snake_case` names, plural table names, singular column names, a surrogate primary key named `id` on every table, a composite primary key only on a pure join table, and foreign keys named `<singular_table>_id`.

#### Scenario: Join table keeps a composite key
- **WHEN** a table holds only `user_id` and `role_id` and their link
- **THEN** the skill SHALL allow a composite primary key on those two columns

### Requirement: Types for time and money
The skill SHALL require timestamps stored in UTC, `created_at` and `updated_at` on every core table, and money or exact measures stored as an exact decimal with stated precision or as an integer in the smallest unit. It SHALL forbid a float type for money.

#### Scenario: Float money is a breach
- **WHEN** a column `cost` is declared `REAL`, `FLOAT` or `DOUBLE`
- **THEN** the skill SHALL name it a breach and give the exact type to use

### Requirement: States and soft deletes
The skill SHALL require a text column with a `CHECK` constraint for a fixed set of states or a lookup table for a set that changes, and SHALL forbid a database `ENUM` type. A soft delete SHALL use a nullable `deleted_at` timestamp and never an `is_deleted` flag.

#### Scenario: Enum type is a breach
- **WHEN** a schema creates a Postgres `ENUM` type
- **THEN** the skill SHALL name it a breach and offer the `CHECK` or lookup-table form

### Requirement: Point-in-time values are their own data
The skill SHALL state that a value fixed at a moment in time, such as the price on an order line or an address on a shipped parcel, belongs to its own record and is not a derived or copied column. The checklist SHALL ask whether a copied-looking value is such a fact before calling it a breach.

#### Scenario: Order-line price is allowed
- **WHEN** an `order_items` table stores `unit_price` taken from `products` at purchase time
- **THEN** the skill SHALL treat it as allowed and not as a copied column

### Requirement: Caches and read models are an exception
The skill SHALL define two kinds of store: a system of record, which holds the real data, and a cache or read model, which is rebuilt from another source. A cache SHALL be allowed derived and copied columns and external IDs as keys, and SHALL name its source in a comment or in the docs.

#### Scenario: Cache with derived totals is allowed
- **WHEN** a table rebuilt on every start from files stores a derived `message_count`
- **THEN** the skill SHALL treat it as allowed when the source of the data is named

#### Scenario: Cache with no stated source
- **WHEN** a table looks like a cache but nothing names its source
- **THEN** the checklist SHALL ask which kind of store it is before judging it

### Requirement: Dialect sections
The skill SHALL hold one reference file each for Postgres, SQLite, and Drizzle on Postgres, and `SKILL.md` SHALL name each file and say when to read it. Each file SHALL map the core rules to that dialect's types and syntax, and SHALL name what the dialect lacks and the rule to use instead.

#### Scenario: SQLite has no time-zone type
- **WHEN** the SQLite reference is read
- **THEN** it SHALL say to store UTC time as ISO-8601 text ending in `Z` and to enable foreign keys on each connection with `PRAGMA foreign_keys = ON`

#### Scenario: Drizzle syntax is given
- **WHEN** the Drizzle reference is read
- **THEN** it SHALL show the Drizzle form of a time-zone timestamp, an identity key, a foreign key with `onDelete` and an index on a foreign key

#### Scenario: An unlisted dialect
- **WHEN** a project uses a database that has no reference file
- **THEN** the skill SHALL tell Claude to apply the core rules and say that no dialect section covers it

### Requirement: Review checklist
`SKILL.md` SHALL end with a checklist that has one line per rule, worded so a reviewer can answer it from the schema text alone. The first line SHALL ask which kind of store the schema is.

#### Scenario: Checklist starts with the kind of store
- **WHEN** the checklist is read
- **THEN** its first line SHALL ask whether the schema is a system of record or a cache

### Requirement: Rules hold over the user's request
The skill SHALL state that an explicit request from the user, or the project's own `CLAUDE.md`, wins over a rule, and that Claude SHALL say which rule it set aside and why.

#### Scenario: User asks for a cached total
- **WHEN** the user explicitly asks to store an order total on `orders`
- **THEN** Claude SHALL store it and say that this sets aside the no-derived-columns rule

### Requirement: Pointer rule loads in every session
The toolkit SHALL ship `toolkit/rules/jois-code-data-model.md` with no `paths:` frontmatter, listed among the unscoped rules of `check_toolkit.py`. It SHALL tell Claude to load `jois-data-model-principles` before it designs or changes a database schema, and to dispatch `data-model-reviewer` once a schema change is done. It SHALL stay within 15 lines of body text.

#### Scenario: Rule has no paths
- **WHEN** `check_toolkit.py` runs
- **THEN** it SHALL accept the rule as unscoped and fail if a `paths:` list is added

#### Scenario: Rule is short
- **WHEN** the rule's body is counted
- **THEN** it SHALL hold at most 15 lines

#### Scenario: Schema in a Python string
- **WHEN** Claude edits `CREATE TABLE` text inside a Python file in a session with the rule installed
- **THEN** the rule SHALL tell Claude to load the skill first, whatever the file is called

### Requirement: Examples use made-up names
Every example in the skill, the rule and their reference files SHALL use made-up tables such as `users`, `orders` and `order_items`, and SHALL NOT name a real project, organization or person.

#### Scenario: Example tables
- **WHEN** the skill's examples are read
- **THEN** they SHALL use only made-up table names
