import test from 'node:test';
import assert from 'node:assert/strict';
import { readEr, columnOf, isStubTable, isJoinTable, nullability, pluralize, singular, singulars, snakeCase } from '../../skills/jois-story-plan/diagrams/er.js';

const FULL = `erDiagram
    user_accounts ||--o{ sessions : "signs in through"
    sessions {
        uuid id PK
        uuid user_account_id FK
        varchar token_hash UK "unique, hashed"
        timestamptz revoked_at "nullable: still active until the person signs out"
        timestamptz created_at
    }`;

test('a full table is read with its types, columns, keys and comments', () => {
  const { tables, problems } = readEr(FULL);
  assert.deepEqual(problems, []);
  const sessions = tables.get('sessions');
  assert.equal(sessions.declared, true);
  assert.deepEqual(sessions.columns.map((c) => [c.type, c.name, c.keys, c.comment]), [
    ['uuid', 'id', ['PK'], ''],
    ['uuid', 'user_account_id', ['FK'], ''],
    ['varchar', 'token_hash', ['UK'], 'unique, hashed'],
    ['timestamptz', 'revoked_at', [], 'nullable: still active until the person signs out'],
    ['timestamptz', 'created_at', [], ''],
  ]);
  assert.equal(sessions.line, 3);
  assert.equal(columnOf(sessions, 'token_hash').line, 6);
});

test('a relationship is read with its tables, its cardinality and its label', () => {
  const { relationships, tables } = readEr(FULL);
  assert.deepEqual(relationships, [{ line: 2, from: 'user_accounts', to: 'sessions', fromMany: false, toMany: true, label: 'signs in through' }]);
  assert.equal(tables.get('user_accounts').declared, false, 'a table only a relationship names is not declared');
});

test('a stub is a table whose id comment says which slice owns it', () => {
  const { tables } = readEr('erDiagram\n  user_accounts {\n    uuid id PK "(see registration)"\n    varchar email UK "(see registration)"\n    timestamptz last_seen_at\n  }\n  roles {\n    uuid id PK\n  }');
  assert.equal(isStubTable(tables.get('user_accounts')), true);
  assert.equal(isStubTable(tables.get('roles')), false);
});

test('a pure join table has no id and exactly two columns, both PK and FK', () => {
  const { tables } = readEr('erDiagram\n  user_roles {\n    uuid user_id PK, FK\n    uuid role_id PK, FK\n  }\n  grants {\n    uuid user_id PK, FK\n    uuid role_id PK, FK\n    timestamptz granted_at\n  }\n  marks {\n    uuid id PK\n    uuid user_id PK, FK\n  }');
  assert.deepEqual(columnOf(tables.get('user_roles'), 'user_id').keys, ['PK', 'FK']);
  assert.equal(isJoinTable(tables.get('user_roles')), true);
  assert.equal(isJoinTable(tables.get('grants')), false, 'a third column makes it a table of its own');
  assert.equal(isJoinTable(tables.get('marks')), false, 'a table with an id is not a join table');
});

test('a nullable comment gives its reason, an empty reason is empty, and any other comment is NOT NULL', () => {
  const { tables } = readEr(FULL);
  const sessions = tables.get('sessions');
  assert.deepEqual(nullability(columnOf(sessions, 'revoked_at')), { nullable: true, reason: 'still active until the person signs out' });
  assert.deepEqual(nullability(columnOf(sessions, 'token_hash')), { nullable: false, reason: '' });
  assert.deepEqual(nullability({ comment: 'nullable:' }), { nullable: true, reason: '' });
});

test('many-to-many links read as many on both sides, and one-to-one as many on neither', () => {
  const { relationships } = readEr('erDiagram\n  users }o--o{ roles : "hold"\n  users ||--|| profiles : "has"\n  posts }|..|{ tags : "carry"');
  assert.deepEqual(relationships.map((r) => [r.from, r.to, r.fromMany, r.toMany]), [['users', 'roles', true, true], ['users', 'profiles', false, false], ['posts', 'tags', true, true]]);
});

test('an empty block on one line and a comment line are read', () => {
  const { tables, problems } = readEr('erDiagram\n  %% a note\n  stubs {}\n  other {\n  }');
  assert.deepEqual(problems, []);
  assert.deepEqual([...tables.keys()], ['stubs', 'other']);
});

test('an unreadable line and an unclosed block are reported with their line', () => {
  const bad = readEr('erDiagram\n  t {\n    numeric(12,2) price\n  }');
  assert.equal(bad.problems[0].line, 3);
  assert.match(bad.problems[0].message, /in the table t is not/);
  assert.match(readEr('erDiagram\n  t {\n    uuid id PK').problems[0].message, /table t is never closed/);
  assert.match(readEr('erDiagram\n  nonsense here').problems[0].message, /neither a table block nor a relationship/);
});

test('plurals: add s, es after s, x, ch and sh, ies after a consonant and y', () => {
  assert.equal(pluralize('session'), 'sessions');
  assert.equal(pluralize('user_account'), 'user_accounts');
  assert.equal(pluralize('category'), 'categories');
  assert.equal(pluralize('day'), 'days');
  assert.equal(pluralize('address'), 'addresses');
  assert.equal(pluralize('box'), 'boxes');
  assert.equal(pluralize('batch'), 'batches');
  assert.equal(pluralize('dish'), 'dishes');
});

test('singulars: strip s, es after s, x, ch and sh, and ies back to y; the ambiguous -ses lists both', () => {
  assert.equal(singular('sessions'), 'session');
  assert.equal(singular('user_accounts'), 'user_account');
  assert.equal(singular('categories'), 'category');
  assert.equal(singular('days'), 'day');
  assert.deepEqual(singulars('addresses'), ['address', 'addresse']);
  assert.deepEqual(singulars('responses'), ['respons', 'response']);
  assert.deepEqual(singulars('boxes'), ['box', 'boxe']);
  assert.deepEqual(singulars('batches'), ['batch', 'batche']);
  assert.deepEqual(singulars('dishes'), ['dish', 'dishe']);
  assert.deepEqual(singulars('people'), []);
  assert.equal(singular('people'), 'people', 'a word that does not end in s stays as it is');
});

test('the plural of a singular reads back to the singular', () => {
  for (const word of ['session', 'category', 'address', 'box', 'batch', 'dish', 'day', 'user_account']) {
    assert.ok(singulars(pluralize(word)).includes(word), word);
  }
});

test('a class name becomes snake_case', () => {
  assert.equal(snakeCase('UserAccount'), 'user_account');
  assert.equal(snakeCase('Order'), 'order');
  assert.equal(snakeCase('HTTPLog'), 'http_log');
});
