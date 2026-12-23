import test from 'node:test';
import assert from 'node:assert/strict';
import { afterRead } from '#frontend/src/tools/docs-editor/report-reload.ts';
import type { ShownReport } from '#frontend/src/tools/docs-editor/report-reload.ts';

const shown: ShownReport = { name: 'a.md', content: 'old', error: null };

test('the same text leaves what is shown untouched', () => {
  const next = afterRead(shown, 'a.md', { ok: true, content: 'old' });

  assert.equal(next, shown);
});

test('new text replaces the old text', () => {
  const next = afterRead(shown, 'a.md', { ok: true, content: 'new' });

  assert.deepEqual(next, { name: 'a.md', content: 'new', error: null });
});

test('a failed read keeps the last text and gives the reason', () => {
  const next = afterRead(shown, 'a.md', { ok: false, message: 'busy' });

  assert.deepEqual(next, { name: 'a.md', content: 'old', error: 'busy' });
});

test('a successful read after a failure removes the reason', () => {
  const failed = afterRead(shown, 'a.md', { ok: false, message: 'busy' });

  const next = afterRead(failed, 'a.md', { ok: true, content: 'old' });

  assert.deepEqual(next, shown);
});

test('a failed first read of another report does not show the earlier text', () => {
  const next = afterRead(shown, 'b.md', { ok: false, message: 'busy' });

  assert.deepEqual(next, { name: 'b.md', content: null, error: 'busy' });
});
