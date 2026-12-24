import test from 'node:test';
import assert from 'node:assert/strict';
import { fieldsOf, listLine, lostText, shownView, toFillText, wasText } from '#frontend/src/tools/docs-editor/placeholder-fields.ts';
import { placesOf } from '#frontend/src/tools/docs-editor/report-places.ts';
import { emptyEntry, resolveValues, setValue } from '#shared/docs/placeholder-values.ts';

const places = placesOf('# Mock\n\n## Budget\n\n[TBC] and <DEV1>\n\nStaff: [TBC]\n\nStaff: [TBC]\n\n<DEV1>');

test('gives one field for each name and then one for each [TBC]', () => {
  const fields = fieldsOf(places);

  assert.deepEqual(fields.map((field) => [field.label, field.count]), [
    ['<DEV1>', 2], ['Budget, and <DEV1>', 1], ['Budget, Staff', 1], ['Budget, Staff (2)', 1],
  ]);
  assert.equal(new Set(fields.map((field) => field.key)).size, 4);
});

test('keeps the keys when a value is typed and shows it as typed', () => {
  const field = fieldsOf(places)[0];
  const entry = setValue(emptyEntry(), places, field.place, ' alice ', 'mock-id');

  const filled = fieldsOf(places, resolveValues(places, entry).values);

  assert.equal(filled[0].typed, ' alice ');
  assert.deepEqual(filled.map((one) => one.key), fieldsOf(places).map((one) => one.key));
});

test('shows values only when there is one, unless the user chose', () => {
  const filled = setValue(emptyEntry(), places, places[1], 'alice', 'mock-id');

  assert.equal(shownView(null, emptyEntry()), 'placeholders');
  assert.equal(shownView(null, filled), 'values');
  assert.equal(shownView('placeholders', filled), 'placeholders');
  assert.equal(shownView(null, null), 'placeholders');
});

test('words the counts', () => {
  assert.equal(toFillText(1), '1 placeholder to fill');
  assert.equal(toFillText(8), '8 placeholders to fill');
  assert.equal(lostText(1), '1 value lost its place.');
  assert.equal(lostText(2), '2 values lost their place.');
  assert.equal(listLine(2, 8), '2 open comments · 8 unfilled');
  assert.equal(listLine(null, 8), '8 unfilled');
  assert.equal(listLine(1, undefined), '1 open comment');
  assert.equal(wasText({ kind: 'named', name: '<LEAD>', value: 'carol', places: 2 }), 'Was: <LEAD>, 2 places');
});
