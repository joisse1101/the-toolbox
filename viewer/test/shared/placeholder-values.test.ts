import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  clearValues, countUnfilled, countValues, discardValue, emptyEntry, formatEntry, privateValuesOf, readEntry,
  reassignValue, resolveValues, setValue,
} from '../../shared/docs/placeholder-values.ts';
import type { Place, StoredEntry, TbcPlace } from '../../shared/docs/placeholder-values.ts';
import { findPlaceholders } from '../../shared/docs/placeholders.ts';

// The places of a report written one block per line: `# Heading`, `Label: words`, or a table row `Label | words`. The
// label of a [TBC] is its heading and the words before the colon or the bar.
function places(...lines: string[]): Place[] {
  const text = lines.map((line) => line.replace(/^# /, '')).join('\n');
  const headingAt: { at: number; words: string }[] = [];
  let at = 0;
  for (const line of lines) {
    if (line.startsWith('# ')) headingAt.push({ at, words: line.slice(2) });
    at += line.replace(/^# /, '').length + 1;
  }
  const found = findPlaceholders(text).map(({ index, text: words, kind }): Place => {
    const span = { text: words, start: index, end: index + words.length };
    if (kind === 'named') return { kind, ...span };
    const heading = headingAt.findLast((item) => item.at <= index)?.words ?? '';
    const row = text.slice(text.lastIndexOf('\n', index) + 1, index).split(/[:|]/)[0].trim();
    return {
      kind, ...span, heading, label: `${heading || 'Cover'}, ${row}`,
      before: text.slice(Math.max(0, span.start - 40), span.start), after: text.slice(span.end, span.end + 40), shared: 1,
    };
  });
  const tbc = found.filter((place): place is TbcPlace => place.kind === 'tbc');
  for (const place of tbc) place.shared = tbc.filter((other) => other.label === place.label).length;
  return found;
}

// The entry after the user typed `values` into the places, in order; an empty text leaves a place unfilled.
function filled(at: Place[], ...values: string[]): StoredEntry {
  return values.reduce((entry, value, index) => (value ? setValue(entry, at, at[index], value, `v${index}`) : entry), emptyEntry());
}

const shown = (at: Place[], entry: StoredEntry) => resolveValues(at, entry).values.map((item) => item?.value ?? null);
const lost = (at: Place[], entry: StoredEntry) => resolveValues(at, entry).unplaced.map((item) => item.value);

const BUDGET = ['# Budget', 'Item | Amount', 'Staff Cost | [TBC]', 'Software Licences | MOCK 90'];

// ---- Filling ----

test('a named value fills every place of its name and nothing else', () => {
  const at = places('<DEV1> and <DEV2>', 'Later <DEV1> again <DEV1>');
  const entry = filled(at, 'alice');
  assert.deepEqual(shown(at, entry), ['alice', null, 'alice', 'alice']);
  assert.deepEqual(entry.named, [{ name: '<DEV1>', value: 'alice', places: 3 }]);
});

test('each [TBC] has its own value', () => {
  const at = places('Owner: [TBC]', 'Date: [TBC]');
  assert.deepEqual(shown(at, filled(at, 'alice')), ['alice', null]);
});

test('outer white space is kept as typed and left out where the value is used', () => {
  const at = places('Owner: [TBC]');
  const { values } = resolveValues(at, filled(at, ' alice jdoe '));
  assert.deepEqual([values[0]?.value, values[0]?.typed], ['alice jdoe', ' alice jdoe ']);
});

test('nothing but white space removes the value', () => {
  const at = places('<LEAD> and [TBC]');
  let entry = filled(at, 'carol', 'bob');
  entry = setValue(entry, at, at[0], '   ', 'x');
  entry = setValue(entry, at, at[1], '', 'x');
  assert.deepEqual(entry, emptyEntry());
  assert.equal(setValue(entry, at, at[0], ' ', 'x'), entry);
});

test('typing again changes the value that is there and keeps its id', () => {
  const at = places('Owner: [TBC]');
  const entry = setValue(filled(at, 'al'), at, at[0], 'alice', 'other');
  assert.deepEqual(entry.tbc.map((item) => [item.id, item.value]), [['v0', 'alice']]);
  assert.equal(setValue(entry, at, at[0], 'alice', 'more'), entry);
});

test('the entry stays the same object while nothing changes', () => {
  const at = places('# Budget', '<LEAD>: [TBC]');
  const entry = filled(at, 'carol', 'bob');
  assert.equal(resolveValues(at, entry).entry, entry);
  assert.equal(resolveValues([], entry).entry, entry);
});

// ---- Keep a value on its place ----

test('text added above keeps the value, and the stored place follows', () => {
  const entry = filled(places(...BUDGET), 'bob');
  const at = places('A new paragraph.', 'And one more.', ...BUDGET);
  assert.deepEqual(shown(at, entry), ['bob']);
  const edited = places('# Budget', 'All sums are mock.', 'Staff Cost | [TBC]');
  const next = resolveValues(edited, entry).entry;
  assert.notEqual(next, entry);
  assert.equal(next.tbc[0].place.before, (edited[0] as TbcPlace).before);
  assert.equal(resolveValues(edited, next).entry, next);
});

test('another [TBC] added above, with other words around it, leaves the filled one alone', () => {
  const entry = filled(places(...BUDGET), 'bob');
  assert.deepEqual(shown(places('# Plan', 'Owner: [TBC]', ...BUDGET), entry), [null, 'bob']);
  assert.deepEqual(shown(places('# Budget', 'Staff Cost: about [TBC]', ...BUDGET.slice(1)), entry), [null, 'bob']);
});

test('a replaced row leaves the new place unfilled and the value without a place', () => {
  const entry = filled(places(...BUDGET), 'bob');
  const at = places('# Budget', 'Item | Amount', 'People and services | [TBC]', 'Software Licences | MOCK 90');
  assert.deepEqual(shown(at, entry), [null]);
  assert.deepEqual(lost(at, entry), ['bob']);
});

// Two places that nothing around them tells apart.
const PAIR = ['Some words in between.', 'Name | [TBC] days.'];
const TWINS = ['# Team', ...PAIR, ...PAIR, 'Some words in between.'];
const ONE_TWIN = ['# Team', ...PAIR, 'Some words in between.'];

test('look-alikes keep their values by their order while there are as many', () => {
  const at = places(...TWINS);
  assert.deepEqual(shown(places('Added above.', ...TWINS), filled(at, 'alice', 'bob')), ['alice', 'bob']);
});

test('one of two look-alikes removed: neither value goes to the one that stays', () => {
  const entry = filled(places(...TWINS), 'alice', 'bob');
  const at = places(...ONE_TWIN);
  assert.deepEqual(shown(at, entry), [null]);
  assert.deepEqual(lost(at, entry), ['alice', 'bob']);
});

test('one of two look-alikes removed with only one filled: it has no place either', () => {
  const entry = filled(places(...TWINS), '', 'bob');
  const at = places(...ONE_TWIN);
  assert.deepEqual(shown(at, entry), [null]);
  assert.deepEqual(lost(at, entry), ['bob']);
});

test('a look-alike does not reach another label through the words around it', () => {
  const entry = filled(places(...TWINS), 'alice', 'bob');
  const at = places('# Crew', ...ONE_TWIN.slice(1));
  assert.deepEqual(shown(at, entry), [null]);
});

test('a third look-alike leaves the values without a place', () => {
  const entry = filled(places(...TWINS), 'alice', 'bob');
  assert.deepEqual(shown(places('# Team', ...PAIR, ...PAIR, ...PAIR, 'Some words in between.'), entry), [null, null, null]);
});

test('places that share a label are told apart by the words around them, also when one goes', () => {
  const lines = [
    '# Plan', 'Date: the design is due on [TBC], as the design team said.', 'Date: the build work ends on [TBC], as the build team said.',
  ];
  const entry = filled(places(...lines), 'May', 'June');
  assert.deepEqual(shown(places(lines[0], lines[2], lines[1]), entry), ['June', 'May']);
  assert.deepEqual(shown(places(lines[0], lines[2]), entry), ['June']);
  assert.deepEqual(lost(places(lines[0], lines[2]), entry), ['May']);
});

test('under a renamed heading the words around the place keep the value', () => {
  const lines = ['# Plan', 'The owner of this work is [TBC] for now.'];
  const entry = filled(places(...lines), 'alice');
  const at = places('# Roadmap', lines[1]);
  assert.deepEqual(shown(at, entry), ['alice']);
  assert.equal(resolveValues(at, entry).entry.tbc[0].place.heading, 'Roadmap');
});

test('words that fit two places under other labels move no value', () => {
  const line = 'The owner of this work is [TBC] for the time being.';
  const entry = filled(places('# Plan', line), 'alice');
  const at = places('# One', line, '# Two', line);
  assert.deepEqual(shown(at, entry), [null, null]);
});

test('words that fitted two places when stored move no value to the one that stays', () => {
  const line = 'The owner of this work is [TBC] for the time being.';
  const entry = filled(places('# One', line, '# Two', line), 'alice');
  assert.deepEqual(shown(places('# Two', line), entry), [null]);
});

test('an earlier step wins the place', () => {
  const byLabel = filled(places('# Plan', 'Owner: [TBC] today'), 'alice').tbc[0];
  const byWords = filled(places('# Old', 'Owner: [TBC] today'), 'bob').tbc[0];
  const entry = { ...emptyEntry(), tbc: [{ ...byWords, id: 'w' }, byLabel] };
  const at = places('# Plan', 'Owner: [TBC] today');
  assert.deepEqual(shown(at, entry), ['alice']);
  assert.deepEqual(lost(at, entry), ['bob']);
});

test('two values for one place: the one stored with exactly that place takes it, else neither', () => {
  const at = places('# Plan', 'Owner: [TBC] today');
  const stale = (value: string, line: string) => ({ ...filled(places('# Plan', line), value).tbc[0], id: value });
  const both = { ...emptyEntry(), tbc: [stale('alice', 'Owner: [TBC] last week'), stale('bob', 'Owner: [TBC] next year')] };
  assert.deepEqual(shown(at, both), [null]);
  assert.deepEqual(lost(at, both), ['alice', 'bob']);
  const typed = setValue(both, at, at[0], 'carol', 'c');
  assert.deepEqual(shown(at, typed), ['carol']);
  assert.deepEqual(lost(at, typed), ['alice', 'bob']);
});

// ---- Returning, reassigning, discarding, clearing ----

test('a removed named placeholder is listed with its count and fills again when it returns', () => {
  const at = places('<LEAD> and <LEAD>');
  const entry = filled(at, 'carol');
  const without = resolveValues(places('Nobody.'), entry);
  assert.equal(without.entry, entry);
  assert.deepEqual(without.unplaced, [{ kind: 'named', name: '<LEAD>', value: 'carol', places: 2 }]);
  assert.deepEqual(shown(at, without.entry), ['carol', 'carol']);
});

test('a [TBC] value returns when its text does', () => {
  const at = places(...BUDGET);
  const entry = filled(at, 'bob');
  const half = resolveValues(places('# Budget', 'Item | Amount'), entry);
  assert.equal(half.entry, entry);
  assert.deepEqual(half.unplaced.map((item) => item.value), ['bob']);
  assert.deepEqual(shown(at, half.entry), ['bob']);
});

test('a value without a place is reassigned to an unfilled place', () => {
  const entry = filled(places(...BUDGET), 'bob');
  const at = places('# Budget', 'People and services | [TBC]');
  const next = reassignValue(entry, at, { kind: 'tbc', id: 'v0' }, at[0], 'unused');
  assert.deepEqual(shown(at, next), ['bob']);
  assert.deepEqual(lost(at, next), []);
});

test('a value moves between a named placeholder and a [TBC]', () => {
  const at = places('Owner: [TBC]');
  const named = filled(places('<LEAD> leads.'), 'carol');
  const onTbc = reassignValue(named, at, { kind: 'named', name: '<LEAD>' }, at[0], 'new');
  assert.deepEqual([onTbc.named.length, onTbc.tbc[0].id, shown(at, onTbc)[0]], [0, 'new', 'carol']);
  const back = places('<DEV1> and <DEV1>');
  const onName = reassignValue(onTbc, back, { kind: 'tbc', id: 'new' }, back[0], 'unused');
  assert.deepEqual(onName, { ...emptyEntry(), named: [{ name: '<DEV1>', value: 'carol', places: 2 }] });
});

test('reassigning to one of two look-alikes puts the value on that one', () => {
  const at = places(...TWINS);
  const entry = filled(places(...BUDGET), 'bob');
  const next = reassignValue(entry, at, { kind: 'tbc', id: 'v0' }, at[1], 'unused');
  assert.deepEqual(shown(at, next), [null, 'bob']);
});

test('reassigning refuses a filled place and a value that has a place', () => {
  const at = places('Owner: [TBC]', 'Date: [TBC]');
  const entry = filled(at, 'alice');
  assert.equal(reassignValue(entry, at, { kind: 'tbc', id: 'v0' }, at[1], 'x'), entry);
  const gone = { ...entry, named: [{ name: '<LEAD>', value: 'carol', places: 1 }] };
  assert.equal(reassignValue(gone, at, { kind: 'named', name: '<LEAD>' }, at[0], 'x'), gone);
});

test('discarding removes one value', () => {
  const at = places('<LEAD> and [TBC]');
  const entry = filled(at, 'carol', 'bob');
  assert.deepEqual(discardValue(entry, { kind: 'named', name: '<LEAD>' }).named, []);
  assert.deepEqual(discardValue(entry, { kind: 'tbc', id: 'v1' }).tbc, []);
  assert.equal(discardValue(entry, { kind: 'tbc', id: 'none' }), entry);
});

test('clearing removes every value, also those without a place', () => {
  const entry = filled(places('<LEAD> and [TBC]'), 'carol', 'bob');
  assert.equal(countValues(entry), 2);
  assert.deepEqual(clearValues(entry), emptyEntry());
  const empty = emptyEntry();
  assert.equal(clearValues(empty), empty);
});

// ---- Counts and the private values ----

test('unfilled counts a name once and each [TBC] once', () => {
  const at = places('<DEV1> <DEV1> <DEV1>', 'Owner: [TBC]', 'Date: [TBC]');
  assert.equal(countUnfilled(at, emptyEntry()), 3);
  assert.equal(countUnfilled(at, setValue(emptyEntry(), at, at[3], 'alice', 'a')), 2);
});

test('lists the values with their placeholder and the label of a [TBC]', () => {
  assert.deepEqual(privateValuesOf(filled(places('# Budget', '<LEAD>', 'Staff Cost | [TBC]'), ' carol ', '90')), [
    { value: 'carol', placeholder: '<LEAD>' },
    { value: '90', placeholder: '[TBC]', label: 'Budget, Staff Cost' },
  ]);
});

// ---- The stored entry ----

test('reads back what it wrote, and nothing stored is an empty entry', () => {
  const entry = filled(places('<LEAD> and [TBC]'), 'carol', 'bob');
  assert.deepEqual(readEntry(formatEntry(entry)), { ok: true, entry });
  assert.deepEqual(readEntry(null), { ok: true, entry: emptyEntry() });
});

test('a broken entry and an entry of another version or shape are unreadable', () => {
  const entry = filled(places('<LEAD> and [TBC]'), 'carol', 'bob');
  const [named] = entry.named;
  const [tbc] = entry.tbc;
  const wrong = [
    '', '{', 'null', '[]', '{"version":1}',
    ...[
      { ...entry, version: 2 },
      { ...entry, named: {} },
      { ...entry, named: [{ ...named, value: 5 }] },
      { ...entry, named: [{ ...named, value: '  ' }] },
      { ...entry, named: [{ ...named, places: 0 }] },
      { ...entry, named: [named, named] },
      { ...entry, tbc: [{ ...tbc, id: 1 }] },
      { ...entry, tbc: [{ ...tbc, place: { ...tbc.place, order: -1 } }] },
      { ...entry, tbc: [{ ...tbc, place: { ...tbc.place, label: undefined } }] },
      { ...entry, tbc: [tbc, tbc] },
    ].map((data) => JSON.stringify(data)),
  ];
  for (const text of wrong) assert.deepEqual(readEntry(text), { ok: false }, text);
});
