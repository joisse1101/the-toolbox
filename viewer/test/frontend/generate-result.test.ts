import test from 'node:test';
import assert from 'node:assert/strict';
import { generateResultOf } from '#frontend/src/tools/docs-editor/generate-result.ts';
import { placesOf } from '#frontend/src/tools/docs-editor/report-places.ts';

const places = placesOf(
  [
    'Prepared By: [TBC]',
    '<DEV1> and <DEV1>, led by <LEAD> and <LEAD>.',
    '## Budget',
    '| Item | Cost |\n| --- | --- |\n| Staff Cost | [TBC] |\n| Services Expenses | [TBC] |',
    '## Development Plan',
    'Release date: [TBC]',
  ].join('\n\n'),
);
const values = ['jdoe', 'alice', 'alice', 'carol', 'carol', 'MOCK 1,200', null, null];

test('says how many values were filled at how many places, and which placeholders remain', () => {
  const result = generateResultOf(places, values, [], 6);

  assert.deepEqual(result, {
    downloaded: {
      filled: '4 values filled in (6 places).',
      remaining: '2 placeholders remain: Budget, Services Expenses and Development Plan, Release date.',
    },
    notPlaced: null,
  });
});

test('one of each is said in the singular, and nothing remains when all are filled', () => {
  assert.deepEqual(generateResultOf(placesOf('<LEAD>'), ['carol'], [], 1).downloaded, { filled: '1 value filled in (1 place).', remaining: null });
  assert.deepEqual(generateResultOf(placesOf('<LEAD>'), [null], [], 0).downloaded, {
    filled: 'No values were added.',
    remaining: '1 placeholder remains: <LEAD>.',
  });
});

test('names each value that could not be placed once, with the reason, and counts it as remaining', () => {
  const result = generateResultOf(places, values, [
    { index: 1, reason: 'fewer' },
    { index: 2, reason: 'fewer' },
    { index: 0, reason: 'alike' },
    { index: 5, reason: 'missing' },
  ], 2);

  assert.deepEqual(result.notPlaced, {
    title: 'Nothing was downloaded. 3 values could not be placed safely in the Word file.',
    items: [
      { label: 'Cover, Prepared By', reason: 'the Word file has two places that look the same, so the right one cannot be told apart.' },
      { label: '<DEV1>', reason: 'the Word file has fewer places of this name than the report.' },
      { label: 'Budget, Staff Cost', reason: 'the Word file has no [TBC] left at this place.' },
    ],
    skip: 'Download without these 3 values',
  });
  assert.deepEqual(result.downloaded, {
    filled: '1 value filled in (2 places).',
    remaining: '5 placeholders remain: Cover, Prepared By; <DEV1>; Budget, Staff Cost; Budget, Services Expenses; Development Plan, Release date.',
  });
});

test('no text holds a value', () => {
  const unplaced = places.map((_, index) => ({ index, reason: 'missing' as const })).slice(0, 6);

  const texts = JSON.stringify([generateResultOf(places, values, unplaced, 0), generateResultOf(places, values, [], 6)]);

  for (const value of values) if (value) assert.ok(!texts.includes(value), `holds ${value}`);
});
