import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { appendRow, COLUMNS, commandVersions, median, parseCsv, summaryLines } from '../../benchmark/lib/results.mjs';
import { TOOLKIT } from './helpers.mjs';
import { scratchDir } from './helpers.mjs';

const row = (o = {}) => ({ date: '2026-12-08', git_hash: 'abc1234', versions: 'jois-code/apply=1.0.0', case: 'apply', arm: 'orch=opus;task-applier=sonnet', run: 1, valid: true, reason: '', quality: 0.8, cost_usd: 3, input_tokens: 1000, output_tokens: 200, minutes: 10, ...o });

test('the header is written once and a row with a comma, a quote and a newline round-trips', () => {
  const dir = scratchDir('results-');
  try {
    const file = path.join(dir, 'results.csv');
    appendRow(file, row({ valid: false, quality: '', reason: 'agent "x" ran, on haiku\nsecond line' }));
    appendRow(file, row({ run: 2 }));
    const text = fs.readFileSync(file, 'utf8');
    assert.equal(text.split('\n').filter((l) => l === COLUMNS.join(',')).length, 1);
    const rows = parseCsv(text);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].reason, 'agent "x" ran, on haiku\nsecond line');
    assert.equal(rows[0].valid, 'false');
    assert.equal(rows[0].quality, '');
    assert.equal(rows[1].run, '2');
    assert.deepEqual(Object.keys(rows[0]), COLUMNS);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('an append leaves the earlier bytes of the file unchanged', () => {
  const dir = scratchDir('results-');
  try {
    const file = path.join(dir, 'results.csv');
    appendRow(file, row());
    appendRow(file, row({ run: 2 }));
    const before = fs.readFileSync(file);
    appendRow(file, row({ run: 3, reason: 'a, b' }));
    const after = fs.readFileSync(file);
    assert.ok(after.length > before.length);
    assert.ok(after.subarray(0, before.length).equals(before), 'earlier bytes changed');
    // A file that does not end in a newline gets one before the new row, which is still only an append.
    const bare = path.join(dir, 'bare.csv');
    fs.writeFileSync(bare, `${COLUMNS.join(',')}\n2026-12-08,x,v,apply,a,1,true,,1,1,1,1,1`);
    const bareBefore = fs.readFileSync(bare);
    appendRow(bare, row());
    assert.ok(fs.readFileSync(bare).subarray(0, bareBefore.length).equals(bareBefore));
    assert.equal(parseCsv(fs.readFileSync(bare, 'utf8')).length, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the summary uses valid runs only: median and range', () => {
  const rows = [row({ run: 1, quality: 0.6, cost_usd: 2, minutes: 8 }), row({ run: 2, quality: 0.9, cost_usd: 4, minutes: 12 }), row({ run: 3, quality: 0.1, cost_usd: 9, minutes: 30, valid: false, reason: 'timeout' })].map((r) => ({ ...r, valid: String(r.valid) }));
  const [line] = summaryLines(rows);
  assert.match(line, /quality median 0\.75 \(range 0\.6 to 0\.9\)/);
  assert.match(line, /cost_usd median 3 \(range 2 to 4\)/);
  assert.match(line, /minutes median 10 \(range 8 to 12\)/);
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([]), null);
});

test('summary states one was invalid', () => {
  const rows = [row({ run: 1 }), row({ run: 2 }), row({ run: 3, valid: false, quality: '', reason: 'timeout' })].map((r) => ({ ...r, valid: String(r.valid) }));
  const [line] = summaryLines(rows);
  assert.match(line, /2 valid of 3 runs/);
  assert.match(line, /1 of 3 runs was invalid and left out/);
  assert.equal(summaryLines([...rows, { ...rows[0], case: 'validate' }]).length, 2);
});

test('command versions are read from the command files', () => {
  assert.match(commandVersions(path.join(TOOLKIT, 'commands'), ['jois-code/validate']), /^jois-code\/validate=\d+\.\d+\.\d+$/);
});
