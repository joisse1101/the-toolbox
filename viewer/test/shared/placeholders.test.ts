import test from 'node:test';
import assert from 'node:assert/strict';
import { findPlaceholders } from '#shared/docs/placeholders.ts';

const texts = (value: string) => findPlaceholders(value).map((p) => p.text);

test('[TBC] is found with its position and kind', () => {
  assert.deepEqual(findPlaceholders('Owner: [TBC].'), [{ index: 7, text: '[TBC]', kind: 'tbc' }]);
});

test('named placeholders may hold capitals, digits, _ and -', () => {
  assert.deepEqual(findPlaceholders('<DEV1>'), [{ index: 0, text: '<DEV1>', kind: 'named' }]);
  assert.deepEqual(texts('<L> <TEAM_LEAD> <Q3-BUDGET>'), ['<L>', '<TEAM_LEAD>', '<Q3-BUDGET>']);
});

test('several placeholders in one text come back in order', () => {
  const found = findPlaceholders('<LEAD> asks [TBC] and <DEV1>, then [TBC]');
  assert.deepEqual(found.map((p) => [p.index, p.text, p.kind]), [
    [0, '<LEAD>', 'named'], [12, '[TBC]', 'tbc'], [22, '<DEV1>', 'named'], [35, '[TBC]', 'tbc'],
  ]);
});

test('a second search gives the same answer', () => {
  assert.deepEqual(texts('<DEV1>'), texts('<DEV1>'));
});

test('tags that start in lower case or hold lower case are not placeholders', () => {
  assert.deepEqual(texts('<br> <div> </DIV> <Dev1> <DEV one> <1DEV> [tbc] [ TBC ] TBC'), []);
});

test('web and mail addresses in angle brackets are not placeholders', () => {
  assert.deepEqual(texts('<https://example.com> <HTTPS://EXAMPLE.COM> <alice@example.com>'), []);
});

test('text with no placeholder gives an empty list', () => {
  assert.deepEqual(findPlaceholders('Nothing to fill here, 2 < 3 > 1.'), []);
  assert.deepEqual(findPlaceholders(''), []);
});
