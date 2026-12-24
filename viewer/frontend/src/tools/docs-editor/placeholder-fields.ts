// What the Placeholders panel, the switch and the counts show of a report's placeholders and values. Pure.

import type { PlacedValue, Place, StoredEntry, UnplacedValue } from '#shared/docs/placeholder-values.ts';
import { countValues } from '#shared/docs/placeholder-values.ts';
import { openCountText } from './comment-notice.ts';
import { displayLabels } from './report-places.ts';

export interface PlaceholderField {
  /** Stays the same while the user types, so that the field keeps the focus. */
  key: string;
  kind: Place['kind'];
  label: string;
  /** The first place the field fills. */
  place: Place;
  count: number;
  /** The value as typed; null while unfilled. */
  typed: string | null;
}

/** One field for each named placeholder, then one for each [TBC]. `values` belong to `places`, or are left out. */
export function fieldsOf(places: readonly Place[], values: readonly (PlacedValue | null)[] = []): PlaceholderField[] {
  const labels = displayLabels(places);
  const named = new Map<string, PlaceholderField>();
  const tbc: PlaceholderField[] = [];
  places.forEach((place, index) => {
    const typed = values[index]?.typed ?? null;
    if (place.kind === 'tbc') {
      tbc.push({ key: `tbc:${JSON.stringify([place.label, labels[index]])}`, kind: 'tbc', label: labels[index], place, count: 1, typed });
      return;
    }
    const field = named.get(place.text);
    if (field) field.count += 1;
    else named.set(place.text, { key: `named:${place.text}`, kind: 'named', label: place.text, place, count: 1, typed });
  });
  return [...named.values(), ...tbc];
}

export type ShownView = 'values' | 'placeholders';

/** The user's choice wins. Without one, a report that has a value shows its values. */
export const shownView = (choice: ShownView | null, entry: StoredEntry | null): ShownView =>
  choice ?? (entry && countValues(entry) > 0 ? 'values' : 'placeholders');

const counted = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

export const placeCountText = (count: number): string => counted(count, 'place');

export const toFillText = (count: number): string => `${counted(count, 'placeholder')} to fill`;

export const lostText = (count: number): string => `${counted(count, 'value')} lost ${count === 1 ? 'its' : 'their'} place.`;

export const clearQuestion = (count: number): string => (count === 1 ? 'Clear 1 value?' : `Clear all ${count} values?`);

/** The line of one report in the list. A count that is null or left out is not shown. */
export function listLine(open: number | null, unfilled: number | undefined): string {
  const parts = [open === null ? null : openCountText(open), unfilled === undefined ? null : `${unfilled} unfilled`];
  return parts.filter((part) => part !== null).join(' · ');
}

/** Where a value without a place was. */
export const wasText = (value: UnplacedValue): string =>
  value.kind === 'named' ? `Was: ${value.name}, ${placeCountText(value.places)}` : `Was: ${value.place.label}`;
