import test from 'node:test';
import assert from 'node:assert/strict';
import { wordDiff } from '#frontend/src/shared/lib/word-diff.ts';
import { spaceParts } from '#frontend/src/tools/docs-editor/change-parts.ts';

const shown = (before: string, after: string) => spaceParts(wordDiff(before, after)).map((part) => part.text).join('');

test('removed and added text that would run together get a space between them', () => {
  assert.equal(shown('It returns', 'It results'), 'It returns results');
  assert.deepEqual(spaceParts(wordDiff('It returns', 'It results')), [
    { text: 'It ', kind: 'same' },
    { text: 'returns', kind: 'removed' },
    { text: ' ', kind: 'same' },
    { text: 'results', kind: 'added' },
  ]);
  assert.equal(shown('one two', 'one'), 'one two');
  assert.equal(shown('one', 'one two'), 'one two');
});

test('parts that already have white space where they meet stay as they are', () => {
  const parts = wordDiff('the old report', 'the new report');

  assert.deepEqual(spaceParts(parts), parts);
  assert.deepEqual(spaceParts([{ text: 'a', kind: 'same' }, { text: '\nb', kind: 'added' }]).length, 2);
  assert.deepEqual(spaceParts([]), []);
});
