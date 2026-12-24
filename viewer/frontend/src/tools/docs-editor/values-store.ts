// The private values of the reports, one entry each, in the browser's storage. The storage is passed in, so that the
// tests can stand in for it. No value leaves this module other than to the caller and the storage.

import { countValues, emptyEntry, formatEntry, readEntry } from '#shared/docs/placeholder-values.ts';
import type { StoredEntry } from '#shared/docs/placeholder-values.ts';

export const KEY_PREFIX = 'docs-editor.values:';

export const valuesKey = (folder: string, report: string): string => `${KEY_PREFIX}${JSON.stringify([folder, report])}`;

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export type SavedValues =
  /** `isKept` is false when the storage refused, so that the values are lost when the page closes. */
  | { status: 'ok'; entry: StoredEntry; isKept: boolean }
  /** The stored text is not a valid entry. It is left as it is until the values are cleared. */
  | { status: 'unreadable' };

export function createValuesStore(storage: StorageLike) {
  const memory = new Map<string, StoredEntry>(); // the entries the storage did not take
  const listeners = new Set<() => void>();
  let version = 0;

  /** Says that a stored entry may have changed, also from outside this page. */
  const changed = (): void => {
    version += 1;
    listeners.forEach((listener) => listener());
  };

  const read = (folder: string, report: string): SavedValues => {
    const key = valuesKey(folder, report);
    const held = memory.get(key);
    if (held) return { status: 'ok', entry: held, isKept: false };
    let text: string | null;
    try {
      text = storage.getItem(key);
    } catch {
      // A blocked storage: the page works on without it, and says that nothing is kept.
      return { status: 'ok', entry: emptyEntry(), isKept: false };
    }
    const result = readEntry(text);
    return result.ok ? { status: 'ok', entry: result.entry, isKept: true } : { status: 'unreadable' };
  };

  const save = (key: string, entry: StoredEntry): void => {
    try {
      if (countValues(entry) === 0) storage.removeItem(key);
      else storage.setItem(key, formatEntry(entry));
      memory.delete(key);
    } catch {
      // Refused or full: the values stay in memory, and `read` says that they are not kept.
      memory.set(key, entry);
    }
    changed();
  };

  return {
    read,
    changed,
    /** Saves what `change` makes of the entry as it is stored now. An unreadable entry is never overwritten. */
    update(folder: string, report: string, change: (entry: StoredEntry) => StoredEntry): void {
      const saved = read(folder, report);
      if (saved.status !== 'ok') return;
      const next = change(saved.entry);
      if (next !== saved.entry) save(valuesKey(folder, report), next);
    },
    /** Removes the report's entry, also one that cannot be read. */
    clear(folder: string, report: string): void {
      save(valuesKey(folder, report), emptyEntry());
    },
    /** A number that grows with each change. */
    version: (): number => version,
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

export type ValuesStore = ReturnType<typeof createValuesStore>;
