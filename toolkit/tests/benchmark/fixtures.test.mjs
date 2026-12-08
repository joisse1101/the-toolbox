// The recorded stream-json fixtures hold placeholder data only: every line is JSON, and none holds a real name, path or link.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { FIXTURES } from './helpers.mjs';

function* files(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) yield* files(full);
    else yield full;
  }
}

const streams = fs.readdirSync(path.join(FIXTURES, 'streams')).filter((n) => n.endsWith('.jsonl'));

test('the fixture folder holds the streams the readers need', () => {
  for (const name of ['valid', 'wrong-model', 'model-passed', 'background-haiku', 'never-ran', 'budget-stop', 'unproven']) {
    assert.ok(streams.includes(`${name}.jsonl`), `${name}.jsonl is missing`);
  }
});

for (const name of streams) {
  test(`stream fixture ${name} parses line by line and has an init and a result event`, () => {
    const events = fs.readFileSync(path.join(FIXTURES, 'streams', name), 'utf8').split('\n').filter(Boolean).map((l, i) => {
      try { return JSON.parse(l); } catch (e) { throw new Error(`${name} line ${i + 1}: ${e.message}`); }
    });
    assert.ok(events.some((e) => e.type === 'system' && e.subtype === 'init'), 'no init event');
    assert.ok(events.some((e) => e.type === 'result'), 'no result event');
  });
}

test('no fixture holds a home path, a link, an email or a real-looking session id', () => {
  const bad = [
    [/[A-Za-z]:\+Users\+(?!<you>)/, 'a Windows home path'],
    [/\/(?:home|Users)\/[A-Za-z]/, 'a home path'],
    [/https?:\/\/(?!example\.com)/i, 'a link'],
    [/claude\.ai/i, 'a claude.ai reference'],
    [/[\w.+-]+@(?!example\.com)[\w-]+\.[\w.]+/, 'an email address'],
    [/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i, 'a session id'],
  ];
  for (const file of files(FIXTURES)) {
    const text = fs.readFileSync(file, 'utf8');
    for (const [pattern, what] of bad) assert.doesNotMatch(text, pattern, `${path.relative(FIXTURES, file)} holds ${what}`);
  }
});
