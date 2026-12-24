// The private values of one report's placeholders: the format of a stored entry, which value belongs to which place, and
// one function per action. Pure: no DOM, no storage and no random, so the caller reads and writes the entry and passes
// every id.

import type { PrivateValue } from './private-values.ts';

const VERSION = 1;

/** One placeholder at one position in a report. `start` and `end` are offsets in the report's text. */
export type Place = NamedPlace | TbcPlace;

export interface NamedPlace {
  kind: 'named';
  /** The placeholder as written, brackets included, such as `<LEAD>`. */
  text: string;
  start: number;
  end: number;
}

export interface TbcPlace {
  kind: 'tbc';
  text: string;
  start: number;
  end: number;
  /** The heading above, or '' when there is none. */
  heading: string;
  /** The words that name the place, without the " (2)" that tells equal labels apart on the screen. */
  label: string;
  /** Up to 40 characters of report text before the placeholder, and after it. */
  before: string;
  after: string;
  /** How many places of the report have this heading and label, this one included. */
  shared: number;
}

/** What is kept of the place of a `[TBC]` value, so that it can be found again. */
export interface StoredPlace {
  heading: string;
  label: string;
  before: string;
  after: string;
  /** How many places had this heading and label. */
  shared: number;
  /** How many of those also had the same words on both sides, so that they could not be told apart. */
  alike: number;
  /** The position among those, from 0 in the order of the report. */
  order: number;
  /** How many places in the whole report had the same words on both sides. */
  inReport: number;
}

export interface NamedValue {
  /** The placeholder as written, such as `<LEAD>`. */
  name: string;
  /** As typed. */
  value: string;
  /** How many places it filled when last seen. */
  places: number;
}

export interface TbcValue {
  id: string;
  /** As typed. */
  value: string;
  place: StoredPlace;
}

export interface StoredEntry {
  version: typeof VERSION;
  named: NamedValue[];
  tbc: TbcValue[];
}

export type EntryResult = { ok: true; entry: StoredEntry } | { ok: false };

/** Says which stored value is meant. */
export type ValueRef = { kind: 'named'; name: string } | { kind: 'tbc'; id: string };

export interface PlacedValue {
  ref: ValueRef;
  /** The value to show: without outer white space. */
  value: string;
  /** The value as typed, for its field. */
  typed: string;
}

export type UnplacedValue = ({ kind: 'named' } & NamedValue) | ({ kind: 'tbc' } & TbcValue);

export interface ResolvedValues {
  /** The value of each place, in the order of the places. */
  values: (PlacedValue | null)[];
  /** The stored values that have no place in the report. */
  unplaced: UnplacedValue[];
  /** The entry with the stored places brought up to date; the very entry given when nothing changed. */
  entry: StoredEntry;
}

export const emptyEntry = (): StoredEntry => ({ version: VERSION, named: [], tbc: [] });

// ---- The stored text ----

type Fields = Record<string, unknown>;

const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);
const hasStrings = (value: Fields, names: string[]): boolean => names.every((name) => typeof value[name] === 'string');
const isNumberFrom = (value: unknown, least: number): boolean => Number.isInteger(value) && (value as number) >= least;
const isValue = (value: unknown): boolean => typeof value === 'string' && value.trim() !== '';
const allDiffer = (keys: unknown[]): boolean => new Set(keys).size === keys.length;

function isNamedValue(value: unknown): boolean {
  return isFields(value) && hasStrings(value, ['name']) && isValue(value.value) && isNumberFrom(value.places, 1);
}

function isStoredPlace(value: unknown): boolean {
  if (!isFields(value) || !hasStrings(value, ['heading', 'label', 'before', 'after'])) return false;
  return isNumberFrom(value.shared, 1) && isNumberFrom(value.alike, 1) && isNumberFrom(value.order, 0) && isNumberFrom(value.inReport, 1);
}

function isTbcValue(value: unknown): boolean {
  return isFields(value) && hasStrings(value, ['id']) && isValue(value.value) && isStoredPlace(value.place);
}

function isEntry(value: unknown): value is StoredEntry {
  if (!isFields(value) || value.version !== VERSION) return false;
  const { named, tbc } = value;
  if (!Array.isArray(named) || !Array.isArray(tbc) || !named.every(isNamedValue) || !tbc.every(isTbcValue)) return false;
  return allDiffer((named as NamedValue[]).map((item) => item.name)) && allDiffer((tbc as TbcValue[]).map((item) => item.id));
}

/** The entry in the stored text; null means that nothing is stored. A wrong entry is refused as a whole, never repaired. */
export function readEntry(text: string | null): EntryResult {
  if (text === null) return { ok: true, entry: emptyEntry() };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false };
  }
  return isEntry(data) ? { ok: true, entry: data } : { ok: false };
}

export const formatEntry = (entry: StoredEntry): string => JSON.stringify(entry);

// ---- Which value belongs to which place ----

// How many characters on each side of a placeholder must equal the stored ones.
const NEIGHBOR_LENGTH = 12;

const collapse = (text: string): string => text.replace(/\s+/g, ' ').trim();

function wordsAround({ before, after }: { before: string; after: string }): string {
  return JSON.stringify([collapse(before).slice(-NEIGHBOR_LENGTH), collapse(after).slice(0, NEIGHBOR_LENGTH)]);
}

const labelOf = ({ heading, label }: { heading: string; label: string }): string => JSON.stringify([heading, label]);

const isTbc = (place: Place): place is TbcPlace => place.kind === 'tbc';

function snapshot(place: TbcPlace, all: TbcPlace[]): StoredPlace {
  const sameLabel = all.filter((other) => labelOf(other) === labelOf(place));
  const sameWords = sameLabel.filter((other) => wordsAround(other) === wordsAround(place));
  return {
    heading: place.heading,
    label: place.label,
    before: place.before,
    after: place.after,
    shared: sameLabel.length,
    alike: sameWords.length,
    order: sameWords.indexOf(place),
    inReport: all.filter((other) => wordsAround(other) === wordsAround(place)).length,
  };
}

const PLACE_FIELDS = ['heading', 'label', 'before', 'after', 'shared', 'alike', 'order', 'inReport'] as const;

const isSamePlace = (a: StoredPlace, b: StoredPlace): boolean => PLACE_FIELDS.every((field) => a[field] === b[field]);

// The place a stored one points to by one rule, or nothing when the rule cannot tell for certain.
type Step = (stored: StoredPlace, places: TbcPlace[]) => TbcPlace | undefined;

// Both now and when the value was stored, only one place had this label.
const sameLabel: Step = (stored, places) => {
  const found = places.filter((place) => labelOf(place) === labelOf(stored));
  return stored.shared === 1 && found.length === 1 ? found[0] : undefined;
};

// Several places share the label, so the words around them decide. Places that could not be told apart keep their order,
// as long as there are as many of them as before.
const lookAlikes: Step = (stored, places) => {
  const found = places.filter((place) => labelOf(place) === labelOf(stored));
  if (stored.shared === 1 && found.length < 2) return undefined;
  const fits = found.filter((place) => wordsAround(place) === wordsAround(stored));
  if (stored.alike === 1) return fits.length === 1 ? fits[0] : undefined;
  return found.length === stored.shared && fits.length === stored.alike ? fits[stored.order] : undefined;
};

// The label changed. The words around must have named one place only, then and now.
const otherLabel: Step = (stored, places) => {
  if (stored.inReport !== 1) return undefined;
  const fits = places.filter((place) => wordsAround(place) === wordsAround(stored));
  return fits.length === 1 ? fits[0] : undefined;
};

// Which value each [TBC] takes. An earlier step wins. When one step gives two values the same place, only a value stored
// with exactly that place takes it; otherwise neither does.
function matchTbc(values: TbcValue[], places: TbcPlace[]): Map<TbcPlace, TbcValue> {
  const taken = new Map<TbcPlace, TbcValue>();
  const done = new Set<TbcValue>();
  const blocked = new Set<TbcPlace>();
  for (const step of [sameLabel, lookAlikes, otherLabel]) {
    const claims = new Map<TbcPlace, TbcValue[]>();
    for (const value of values) {
      if (done.has(value)) continue;
      const place = step(value.place, places);
      if (place && !taken.has(place) && !blocked.has(place)) claims.set(place, [...(claims.get(place) ?? []), value]);
    }
    for (const [place, claimants] of claims) {
      claimants.forEach((value) => done.add(value));
      const exact = claimants.length === 1 ? claimants : claimants.filter((value) => isSamePlace(value.place, snapshot(place, places)));
      if (exact.length === 1) taken.set(place, exact[0]);
      else blocked.add(place);
    }
  }
  return taken;
}

const placed = (ref: ValueRef, typed: string): PlacedValue => ({ ref, value: typed.trim(), typed });

/**
 * The value of each place and the values without a place. A named value fills every place of its name. A `[TBC]` value
 * goes to a place only when the place can be told for certain, and a place takes one value at most. A value without a
 * place keeps its stored place, so it returns when the text does.
 */
export function resolveValues(places: Place[], stored: StoredEntry): ResolvedValues {
  const tbcPlaces = places.filter(isTbc);
  const taken = matchTbc(stored.tbc, tbcPlaces);
  const placeOf = new Map([...taken].map(([place, value]) => [value, place]));
  const countOf = (name: string) => places.filter((place) => place.kind === 'named' && place.text === name).length;
  const unplaced: UnplacedValue[] = [];
  let isChanged = false;

  const named = stored.named.map((item) => {
    const count = countOf(item.name);
    if (count === 0) unplaced.push({ kind: 'named', ...item });
    if (count === 0 || count === item.places) return item;
    isChanged = true;
    return { ...item, places: count };
  });
  const tbc = stored.tbc.map((item) => {
    const place = placeOf.get(item);
    if (!place) {
      unplaced.push({ kind: 'tbc', ...item });
      return item;
    }
    const now = snapshot(place, tbcPlaces);
    if (isSamePlace(item.place, now)) return item;
    isChanged = true;
    return { ...item, place: now };
  });

  const values = places.map((place) => {
    if (place.kind === 'tbc') {
      const item = taken.get(place);
      return item ? placed({ kind: 'tbc', id: item.id }, item.value) : null;
    }
    const item = named.find((candidate) => candidate.name === place.text);
    return item ? placed({ kind: 'named', name: item.name }, item.value) : null;
  });

  return { values, unplaced, entry: isChanged ? { version: VERSION, named, tbc } : stored };
}

// ---- Counts ----

/** How many placeholders are left to fill: a name counts once, and each `[TBC]` once. */
export function countUnfilled(places: Place[], stored: StoredEntry): number {
  const { values } = resolveValues(places, stored);
  const unfilled = places.filter((_, index) => !values[index]);
  const names = new Set(unfilled.filter((place) => place.kind === 'named').map((place) => place.text));
  return names.size + unfilled.filter(isTbc).length;
}

/** How many values the report has, those without a place included. */
export const countValues = (entry: StoredEntry): number => entry.named.length + entry.tbc.length;

/** The values of an entry, for the check of a text that is about to be saved. */
export function privateValuesOf(entry: StoredEntry): (PrivateValue & { label?: string })[] {
  return [
    ...entry.named.map((item) => ({ value: item.value.trim(), placeholder: item.name })),
    ...entry.tbc.map((item) => ({ value: item.value.trim(), placeholder: '[TBC]', label: item.place.label })),
  ];
}

// ---- The actions ----

// Each one returns the very entry it was given when it changes nothing.

const hasRef = (ref: ValueRef) => (item: { name?: string; id?: string }) => (ref.kind === 'named' ? item.name === ref.name : item.id === ref.id);

/** Removes one value. */
export function discardValue(entry: StoredEntry, ref: ValueRef): StoredEntry {
  const list: { name?: string; id?: string }[] = ref.kind === 'named' ? entry.named : entry.tbc;
  if (!list.some(hasRef(ref))) return entry;
  if (ref.kind === 'named') return { ...entry, named: entry.named.filter((item) => !hasRef(ref)(item)) };
  return { ...entry, tbc: entry.tbc.filter((item) => !hasRef(ref)(item)) };
}

// Puts `typed` on the place: in the entry of its name, or in the [TBC] entry `id`, which is added when there is none.
function put(entry: StoredEntry, places: Place[], place: Place, typed: string, id: string): StoredEntry {
  if (place.kind === 'named') {
    const item: NamedValue = { name: place.text, value: typed, places: places.filter((other) => other.text === place.text).length };
    const isNew = !entry.named.some((other) => other.name === item.name);
    return { ...entry, named: isNew ? [...entry.named, item] : entry.named.map((other) => (other.name === item.name ? item : other)) };
  }
  const item: TbcValue = { id, value: typed, place: snapshot(place, places.filter(isTbc)) };
  const isNew = !entry.tbc.some((other) => other.id === id);
  return { ...entry, tbc: isNew ? [...entry.tbc, item] : entry.tbc.map((other) => (other.id === id ? item : other)) };
}

/**
 * The value typed for a place, which must be one of `places`. Nothing but white space removes the value. `id` is used
 * only for a `[TBC]` that has no value yet.
 */
export function setValue(stored: StoredEntry, places: Place[], place: Place, typed: string, id: string): StoredEntry {
  const index = places.indexOf(place);
  if (index === -1) return stored;
  const { values, entry } = resolveValues(places, stored);
  const current = values[index];
  if (typed.trim() === '') return current ? discardValue(entry, current.ref) : entry;
  if (current?.typed === typed) return entry;
  return put(entry, places, place, typed, current?.ref.kind === 'tbc' ? current.ref.id : id);
}

/**
 * Moves a value without a place to an unfilled place, which must be one of `places`. `id` is used only when a named
 * value goes to a `[TBC]`.
 */
export function reassignValue(stored: StoredEntry, places: Place[], ref: ValueRef, place: Place, id: string): StoredEntry {
  const index = places.indexOf(place);
  const { values, unplaced, entry } = resolveValues(places, stored);
  const found = unplaced.find((item) => item.kind === ref.kind && hasRef(ref)(item));
  if (index === -1 || values[index] || !found) return stored;
  return put(discardValue(entry, ref), places, place, found.value, ref.kind === 'tbc' ? ref.id : id);
}

/** Removes every value of the report, those without a place included. */
export function clearValues(entry: StoredEntry): StoredEntry {
  return countValues(entry) === 0 ? entry : emptyEntry();
}
