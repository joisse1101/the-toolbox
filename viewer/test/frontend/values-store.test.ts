import test from 'node:test';
import assert from 'node:assert/strict';
import { createValuesStore, valuesKey } from '#frontend/src/tools/docs-editor/values-store.ts';
import type { StorageLike, ValuesStore } from '#frontend/src/tools/docs-editor/values-store.ts';
import { emptyEntry, setValue } from '#shared/docs/placeholder-values.ts';
import type { Place, StoredEntry } from '#shared/docs/placeholder-values.ts';

const FOLDER = 'C:\\Users\\<you>\\mock-reports';
const PLACE: Place = { kind: 'named', text: '<DEV1>', start: 0, end: 6 };

// A stand-in for localStorage. With `refuses`, a write throws as a full or blocked storage does.
function createStorage() {
  const items = new Map<string, string>();
  const storage = {
    items,
    refuses: false,
    getItem: (key: string) => items.get(key) ?? null,
    setItem(key: string, value: string) {
      if (storage.refuses) throw new Error('QuotaExceededError');
      items.set(key, value);
    },
    removeItem(key: string) {
      if (storage.refuses) throw new Error('SecurityError');
      items.delete(key);
    },
  };
  return storage;
}

const fill = (store: ValuesStore, report: string, value: string) =>
  store.update(FOLDER, report, (entry) => setValue(entry, [PLACE], PLACE, value, 'mock-id'));

function valueOf(store: ValuesStore, report: string): string | undefined {
  const saved = store.read(FOLDER, report);
  return saved.status === 'ok' ? saved.entry.named[0]?.value : undefined;
}

test('keeps the values of two reports apart', () => {
  const store = createValuesStore(createStorage());

  fill(store, 'a.md', 'alice');
  fill(store, 'b.md', 'bob');

  assert.equal(valueOf(store, 'a.md'), 'alice');
  assert.equal(valueOf(store, 'b.md'), 'bob');
});

test('still has a value after a restart', () => {
  const storage = createStorage();
  fill(createValuesStore(storage), 'a.md', 'alice');

  const restarted = createValuesStore(storage);

  assert.equal(valueOf(restarted, 'a.md'), 'alice');
  assert.deepEqual(restarted.read(FOLDER, 'a.md'), { status: 'ok', entry: JSON.parse(storage.items.get(valuesKey(FOLDER, 'a.md'))!) as StoredEntry, isKept: true });
});

test('keeps a value in memory and says so when the write is refused', () => {
  const storage = createStorage();
  const store = createValuesStore(storage);
  storage.refuses = true;

  fill(store, 'a.md', 'alice');
  const saved = store.read(FOLDER, 'a.md');

  assert.equal(valueOf(store, 'a.md'), 'alice');
  assert.equal(saved.status === 'ok' && saved.isKept, false);
  assert.equal(storage.items.size, 0);
});

test('says that nothing is kept when the storage cannot be read', () => {
  const blocked: StorageLike = {
    getItem: () => { throw new Error('SecurityError'); },
    setItem: () => { throw new Error('SecurityError'); },
    removeItem: () => { throw new Error('SecurityError'); },
  };
  const store = createValuesStore(blocked);

  assert.deepEqual(store.read(FOLDER, 'a.md'), { status: 'ok', entry: emptyEntry(), isKept: false });
  fill(store, 'a.md', 'alice');
  assert.equal(valueOf(store, 'a.md'), 'alice');
});

test('does not overwrite an entry that cannot be read', () => {
  const storage = createStorage();
  storage.items.set(valuesKey(FOLDER, 'a.md'), '{"version":2}');
  const store = createValuesStore(storage);

  fill(store, 'a.md', 'alice');

  assert.deepEqual(store.read(FOLDER, 'a.md'), { status: 'unreadable' });
  assert.equal(storage.items.get(valuesKey(FOLDER, 'a.md')), '{"version":2}');
});

test('clear removes the entry of one report, also an unreadable one', () => {
  const storage = createStorage();
  const store = createValuesStore(storage);
  fill(store, 'a.md', 'alice');
  storage.items.set(valuesKey(FOLDER, 'b.md'), 'not json');
  fill(store, 'c.md', 'carol');

  store.clear(FOLDER, 'a.md');
  store.clear(FOLDER, 'b.md');

  assert.deepEqual([...storage.items.keys()], [valuesKey(FOLDER, 'c.md')]);
});

test('tells its listeners of each change and of none when nothing changes', () => {
  const store = createValuesStore(createStorage());
  let calls = 0;
  const unsubscribe = store.subscribe(() => { calls += 1; });

  fill(store, 'a.md', 'alice');
  fill(store, 'a.md', 'alice');
  unsubscribe();
  fill(store, 'a.md', 'bob');

  assert.equal(calls, 1);
  assert.equal(store.version(), 2);
});
