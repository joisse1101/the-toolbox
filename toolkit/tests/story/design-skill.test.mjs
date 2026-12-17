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
  assert.match(front, /version: "3\.1\.0"/);
  assert.match(front, /last_updated: "2026-12-17"/);
});

test('the stop rule accepts the replacement tools and stops only for neither', () => {
  assert.match(flat, /The `mcp__claude-artifacts__\*` tools count as the `Artifact` tool/);
  assert.match(flat, /Stop only when the session has neither/);
  assert.match(flat, /use `mcp__claude-artifacts__read_file` with the canvas link as `slug` and the same `path`/);
});

test('the shared loop stops on a failed read and names the replacement tools', () => {
  const loop = fs.readFileSync(path.join(SKILL_DIR, 'references', 'design-loop.md'), 'utf8').replace(/\s+/g, ' ');
  assert.match(loop, /`done:` line counts any failed read/);
  assert.match(loop, /Run no further round and stop the loop/);
  assert.match(loop, /`get_artifact`/);
  assert.match(loop, /has no `done:` line/);
  assert.match(loop, /`<n>` is lower than the number of artboards it was sent/);
  assert.match(loop, /do not resume the designer and do not ask the deletion question/);
  assert.match(loop, /Next, and first in every other run, come the canvas name/);
});

test('a failed read is an early stop with no next line', () => {
  assert.match(flat, /Never print it at an early stop \(nothing was published, the loop stopped on a failed read,/);
  assert.match(flat, /call `list_artifacts` with the same `type`; `get_artifact` gives the version/);
});

test('allowed-tools add the verified comment tools', () => {
  for (const t of ['ArtifactComments', 'mcp__claude-artifacts__get_artifact', 'mcp__claude-artifacts__list_artifacts', 'mcp__claude-artifacts__read_comments', 'mcp__claude-artifacts__reply_comment', 'mcp__claude-artifacts__resolve_comment']) assert.ok(tools.includes(t), t);
});

test('the user checkpoint is in the description and the loop sentence, and the index rows follow it', () => {
  const description = /^description: (.*)$/m.exec(front)[1];
  assert.match(description, /user checkpoint/);
  assert.match(flat, /the user checkpoint \(the user corrects the first drawing by chat, canvas comment or hand edit until they say "go to review"\)/);
  assert.match(flat, /After both reviewers of a round return, run `node <skill folder>\/check-design-index\.mjs <backlog>`/);
  assert.match(flat, /Write no rows during the checkpoint passes\. After the user says "go to review", write the rows from the designer's latest summary/);
  assert.match(flat, /before round 1's index check, and write them again after each review round's designer summary/);
  assert.match(flat, /A correction at the checkpoint that shows a story problem/);
  assert.match(flat, /offer it to `jois-story-propose`/);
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
