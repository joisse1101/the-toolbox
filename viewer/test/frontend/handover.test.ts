import test from 'node:test';
import assert from 'node:assert/strict';
import { handoverCommand } from '#frontend/src/tools/docs-editor/handover.ts';

test('the command names the report without its .md ending', () => {
  assert.equal(handoverCommand('week.md'), '/jois-doc-comments week');
});

test('the ending is dropped in any letter case', () => {
  assert.equal(handoverCommand('week.MD'), '/jois-doc-comments week');
});

test('a name with spaces is kept as it is', () => {
  assert.equal(handoverCommand('week 12 notes.md'), '/jois-doc-comments week 12 notes');
});
