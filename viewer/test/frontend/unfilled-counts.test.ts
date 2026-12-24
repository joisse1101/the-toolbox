import test from 'node:test';
import assert from 'node:assert/strict';
import { createTaskQueue, keepListed, reportsToRead, unfilledCounts, withReport } from '#frontend/src/tools/docs-editor/unfilled-counts.ts';
import type { KnownReports } from '#frontend/src/tools/docs-editor/unfilled-counts.ts';
import { emptyEntry } from '#shared/docs/placeholder-values.ts';
import type { Place } from '#shared/docs/placeholder-values.ts';

const PLACES: Place[] = [{ kind: 'named', text: '<DEV1>', start: 0, end: 6 }];
const reports = [{ name: 'a.md', stamp: '1' }, { name: 'b.md', stamp: '1' }];
const names = (known: KnownReports, open: string | null = null) => reportsToRead(reports, known, open).map((report) => report.name);
const read: KnownReports = new Map([['a.md', { stamp: '1', places: PLACES }], ['b.md', { stamp: '1', places: PLACES }]]);
const count = (known: KnownReports, open: string | null = null, openPlaces: Place[] | null = null) =>
  unfilledCounts(reports, known, open, openPlaces, emptyEntry);

test('reads every listed report at first, but not the open one', () => {
  assert.deepEqual(names(new Map(), 'a.md'), ['b.md']);
});

test('reads a report again when its stamp is new', () => {
  const known = withReport(read, 'b.md', { stamp: '0', places: PLACES });

  assert.deepEqual(names(known), ['b.md']);
});

test('does not read a report with the same stamp', () => {
  assert.deepEqual(names(read), []);
});

test('reads a report that was open once another one is', () => {
  const known = withReport(read, 'a.md', { stamp: null, places: PLACES });

  assert.deepEqual(names(known, 'a.md'), []);
  assert.deepEqual(names(known, 'b.md'), ['a.md']);
});

test('drops a report that left the list, so that it is read again if it returns', () => {
  const kept = keepListed(read, [reports[0]]);

  assert.deepEqual([...kept.keys()], ['a.md']);
  assert.deepEqual(names(kept), ['b.md']);
  assert.equal(keepListed(read, reports), read);
});

test('shows no count for a failed read and does not repeat it for the same stamp', () => {
  const known = withReport(read, 'b.md', { stamp: '1', places: null });

  assert.deepEqual([...count(known)], [['a.md', 1]]);
  assert.deepEqual(names(known), []);
});

test('counts the open report from its own text', () => {
  assert.deepEqual([...count(read, 'a.md', [])], [['a.md', 0], ['b.md', 1]]);
});

test('runs no more tasks at once than its limit', async () => {
  const queue = createTaskQueue(4);
  const finishes: (() => void)[] = [];
  for (let i = 0; i < 6; i += 1) queue(() => new Promise<void>((resolve) => finishes.push(resolve)));
  assert.equal(finishes.length, 4);

  finishes[0]();
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(finishes.length, 5);
});
