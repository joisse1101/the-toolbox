import { useMemo, useSyncExternalStore } from 'react';
import { KEY_PREFIX, createValuesStore } from './values-store.ts';

// `window.localStorage` itself throws when the browser blocks storage, so it is only reached inside a call.
export const valuesStore = createValuesStore({
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
  removeItem: (key) => window.localStorage.removeItem(key),
});

function subscribe(listener: () => void) {
  // Another browser tab changed an entry. A null key means that all of the storage was cleared.
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key.startsWith(KEY_PREFIX)) valuesStore.changed();
  };
  const unsubscribe = valuesStore.subscribe(listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener('storage', onStorage);
    unsubscribe();
  };
}

/** The stored values as they are now: a new object after each change, so that what is computed from it is computed again. */
export function useStoredValues() {
  const version = useSyncExternalStore(subscribe, valuesStore.version);
  return useMemo(() => ({ version, read: valuesStore.read }), [version]);
}
