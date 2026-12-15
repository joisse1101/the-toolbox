import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Pins the hand-off of jois-story-design to the shared design loop: no publish question, no own review or fix rounds,
// the guard before the first pointer write, and the tools the loop needs.

const SKILL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../skills/jois-story-design');
const text = fs.readFileSync(path.join(SKILL_DIR, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
const flat = text.replace(/\s+/g, ' ');
const front = /^---\n([\s\S]*?)\n---\n/.exec(text)[1];
const tools = /^allowed-tools: (.*)$/m.exec(front)[1].split(/,\s*/);

test('the frontmatter carries the new major version and the date of the change', () => {
  assert.match(front, /version: "3\.0\.0"/);
  assert.match(front, /last_updated: "2026-12-15"/);
});

test('allowed-tools add the guard script and the agent tools', () => {
  for (const t of ['Bash(node *ensure-ignored.mjs*)', 'Agent', 'SendMessage', 'Bash(node *write-design-pointer.mjs*)', 'Bash(node *check-design-index.mjs*)']) assert.ok(tools.includes(t), t);
});

test('no publish question, own review rounds or fix rounds remain', () => {
  assert.doesNotMatch(text, /Publish this design\?/);
  for (const heading of ['Ask before you publish', 'Review after publishing', 'Fix, for up to two rounds', 'What the review could not see']) assert.ok(!text.includes(`## ${heading}`) && !text.includes(`### ${heading}`), heading);
  assert.doesNotMatch(flat, /up to 2 rounds|two rounds|asks one yes\/no and publishes/);
});

test('the description names the designer agent, three review rounds and the one deletion question', () => {
  const description = /^description: (.*)$/m.exec(front)[1];
  assert.match(description, /`ui-designer` agent/);
  assert.match(description, /up to 3 rounds/);
  assert.match(description, /deleting artboards/);
});

test('the brief and the loop hand-off are written', () => {
  assert.match(flat, /run the loop in `references\/design-loop\.md`/);
  assert.match(flat, /`<story ID> AC<n>`/);
  assert.match(flat, /lexicon terms/);
  assert.match(flat, /read no artboard yourself/);
  assert.ok(fs.existsSync(path.join(SKILL_DIR, 'references', 'design-loop.md')));
});

test('the guard runs before the first pointer write and no text asks the user to paste the block', () => {
  assert.match(flat, /Before the first write to `designs\.json` in a run, run `node <skill folder>\/ensure-ignored\.mjs/);
  assert.match(flat, /git rm --cached/);
  assert.doesNotMatch(flat, /adds it to `\.gitignore` themselves\. Whenever/);
  assert.ok(fs.existsSync(path.join(SKILL_DIR, 'ensure-ignored.mjs')));
});

test('the index is checked in each round and written after the deletion answer', () => {
  assert.match(flat, /### Check the index in each round/);
  assert.match(flat, /once more after the last review round and the deletion answer/);
  assert.match(flat, /so that no row names a deleted artboard/);
});
