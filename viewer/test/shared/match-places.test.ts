import test from 'node:test';
import assert from 'node:assert/strict';
import { findPlaceholders } from '#shared/docs/placeholders.ts';
import { matchPlaces, surroundingsOf } from '#shared/docs/match-places.ts';
import type { ReportPlace, SurroundedPlace } from '#shared/docs/match-places.ts';

// The places of a plain text, as both sides of a match have them.
function placesIn(text: string): SurroundedPlace[] {
  const found = findPlaceholders(text);
  const around = surroundingsOf(text, found.map((place) => ({ start: place.index, end: place.index + place.text.length })));
  return found.map((place, index) => ({ text: place.text, ...around[index] }));
}

// `filled` holds the positions of the places with a value; left out, every place has one.
const reportIn = (text: string, filled?: number[]): ReportPlace[] =>
  placesIn(text).map((place, index) => ({ ...place, isFilled: filled?.includes(index) ?? true }));

const match = (report: string, word: string, filled?: number[]) => matchPlaces(reportIn(report, filled), placesIn(word));

test('the words around are the letters and digits of the whole text, 12 on each side, without the other placeholders', () => {
  const places = placesIn('Alpha, beta 2026:\n\n- [TBC] <LEAD> “ok” ✓ 🎉 naïve 数据');

  assert.deepEqual(places.map(({ before, after }) => [before, after]), [['Alphabeta2026'.slice(-12), 'oknaïve数据'], ['Alphabeta2026'.slice(-12), 'oknaïve数据']]);
});

test('places in the same number are paired by order', () => {
  const text = 'Owner [TBC]. Date [TBC]. Cost [TBC].';

  assert.deepEqual(match(text, text), { sources: [0, 1, 2], unplaced: [] });
});

test('places that look the same keep their order while there are as many on both sides', () => {
  const text = 'Status today: [TBC]\nStatus today: [TBC]\nStatus today: [TBC]\nStatus today: [TBC]';

  assert.deepEqual(match(text, text), { sources: [0, 1, 2, 3], unplaced: [] });
});

test('an extra [TBC] from an image does not move a value', () => {
  // The report's words hold the image's description too, without its placeholder.
  const report = 'The budget owner is [TBC] for now.\nA chart of sales\nThe release date is [TBC] at best.';
  const word = 'The budget owner is [TBC] for now.\nA chart of [TBC] sales\nThe release date is [TBC] at best.';

  assert.deepEqual(match(report, word), { sources: [0, null, 1], unplaced: [] });
});

test('a place the file no longer has is refused', () => {
  const report = 'The budget owner is [TBC] for now.\nThe release date is [TBC] at best.';

  assert.deepEqual(match(report, 'The budget owner is [TBC] for now.\nThe release date is soon.'), {
    sources: [0],
    unplaced: [{ index: 1, reason: 'missing' }],
  });
});

test('two places of the file that look like a filled one are refused', () => {
  const report = 'alpha bravo charlie [TBC] delta echo foxtrot';
  const word = 'alpha bravo charlie [TBC] delta echo foxtrot alpha bravo charlie [TBC] delta echo foxtrot';

  assert.deepEqual(match(report, word), { sources: [null, null], unplaced: [{ index: 0, reason: 'alike' }] });
});

test('two look-alikes of the report with one place left are both refused', () => {
  const line = 'alpha bravo charlie [TBC] delta echo foxtrot';

  const found = match(`${line} ${line}`, line);

  assert.deepEqual(found.sources, [null]);
  assert.deepEqual(found.unplaced.map((item) => item.reason), ['alike', 'alike']);
});

// The same number on both sides, but not the same set: the image added one and another was lost.
test('one added and one lost never shifts a value', () => {
  const report = 'The owner name is: [TBC] leads.\nOwner name: [TBC] reviews.';
  const word = 'A picture [TBC] here.\nThe owner name is: [TBC] leads.\nOwner name: reviews.';

  assert.deepEqual(match(report, word), { sources: [null, 0], unplaced: [{ index: 1, reason: 'missing' }] });
});

test('one added and one lost does not pair by order on one side that several places share', () => {
  const report = 'Owner name: [TBC] leads the group.\nOwner name: [TBC] reviews all work.\nOwner name: [TBC] ships it.';
  // The picture's [TBC] has the words before the first one and stands where it stood; the last report place is gone.
  const word = 'Owner name: [TBC] picture.\nOwner name: [TBC] leads the group.\nOwner name: [TBC] reviews all work.\nships';

  assert.deepEqual(match(report, word), {
    sources: [null, null, 1],
    unplaced: [{ index: 0, reason: 'missing' }, { index: 2, reason: 'missing' }],
  });
});

test('a pair that agrees on one side only counts, but not on a side that another place has too', () => {
  assert.deepEqual(match('Prepared by [TBC] on Monday.', 'Prepared by [TBC] in June.'), { sources: [0], unplaced: [] });
  assert.deepEqual(match('The owner name is: [TBC] leads.\nThe owner name is: [TBC] ships.', 'The owner name is: [TBC] rests.\nThe owner name is: [TBC] ships.', [0]), {
    sources: [null, null],
    unplaced: [{ index: 0, reason: 'missing' }],
  });
});

test('other quotes, white space and list marks do not matter', () => {
  const report = 'He said "ship [TBC]" -- then left.\nNext: [TBC]';
  const word = '☐ He said “ship  [TBC]” – then\tleft.\n\n• Next: [TBC]';

  assert.deepEqual(match(report, word), { sources: [0, 1], unplaced: [] });
});

test('a named value goes to every place of its name, also to one the file added', () => {
  assert.deepEqual(match('<LEAD> and <DEV1>, then <LEAD>.', 'Chart of <DEV1>. <LEAD> and <DEV1>, then <LEAD>.'), {
    sources: [1, 0, 1, 0],
    unplaced: [],
  });
});

test('a name with fewer places in the file is refused at every place', () => {
  assert.deepEqual(match('<LEAD> and <LEAD>, <DEV1>.', '<LEAD> and, <DEV1>.'), {
    sources: [null, 2],
    unplaced: [{ index: 0, reason: 'fewer' }, { index: 1, reason: 'fewer' }],
  });
});

test('a place without a value is not checked and takes none', () => {
  const report = 'One [TBC] two.\nThree <LEAD> four.\nFive [TBC] six.';
  const word = 'One two. Three four. Five [TBC] six.';

  assert.deepEqual(match(report, word, []), { sources: [null], unplaced: [] });
  assert.deepEqual(match(report, word, [2]), { sources: [2], unplaced: [] });
});

test('a file without any placeholder refuses each filled place', () => {
  assert.deepEqual(match('[TBC] and <LEAD>', 'none'), { sources: [], unplaced: [{ index: 0, reason: 'missing' }, { index: 1, reason: 'fewer' }] });
});
