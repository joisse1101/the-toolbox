import { useEffect, useMemo, useState } from 'react';
import { discardValue, reassignValue, resolveValues, setValue } from '#shared/docs/placeholder-values.ts';
import type { Place, ValueRef } from '#shared/docs/placeholder-values.ts';
import { fieldsOf, shownView } from './placeholder-fields.ts';
import type { PlaceholderField, ShownView } from './placeholder-fields.ts';
import type { ShownValues } from './report-markdown.ts';
import { useStoredValues, valuesStore } from './useValuesStore.ts';

// The user's choice of view, kept until the page is loaded again, so it holds across reports.
let chosenView: ShownView | null = null;

/**
 * The placeholders and values of the open report. `places` are those of its text as last read with success; null before
 * the first such read.
 */
export function usePlaceholders(folder: string, report: string, places: Place[] | null) {
  const stored = useStoredValues();
  const saved = useMemo(() => stored.read(folder, report), [stored, folder, report]);
  const entry = saved.status === 'ok' ? saved.entry : null;
  const resolved = useMemo(() => (places && entry ? resolveValues(places, entry) : null), [places, entry]);
  const fields = useMemo(() => (places ? fieldsOf(places, resolved?.values) : null), [places, resolved]);

  // Only a new text of the report moves the stored places. A change from another browser tab must not, or two tabs with
  // different texts would write in turns.
  useEffect(() => {
    if (places) valuesStore.update(folder, report, (stored) => resolveValues(places, stored).entry);
  }, [folder, report, places]);

  const [choice, setChoice] = useState(chosenView);
  const view = shownView(choice, entry);
  const choose = (next: ShownView) => {
    chosenView = next;
    setChoice(next);
  };

  // As text, so that the report renders again only when a shown value changes.
  const shownText = view === 'values' && resolved ? JSON.stringify(resolved.values.map((value) => value?.value ?? null)) : null;
  const shownValues = useMemo<ShownValues | undefined>(() => (shownText === null ? undefined : JSON.parse(shownText)), [shownText]);

  const update = valuesStore.update.bind(null, folder, report);
  return {
    saved,
    fields,
    unplaced: resolved?.unplaced ?? [],
    view,
    choose,
    shownValues,
    type: (field: PlaceholderField, typed: string) => {
      if (places) update((stored) => setValue(stored, places, field.place, typed, crypto.randomUUID()));
    },
    reassign: (ref: ValueRef, field: PlaceholderField) => {
      if (places) update((stored) => reassignValue(stored, places, ref, field.place, crypto.randomUUID()));
    },
    discard: (ref: ValueRef) => update((stored) => discardValue(stored, ref)),
    clear: () => valuesStore.clear(folder, report),
  };
}

export type Placeholders = ReturnType<typeof usePlaceholders>;
