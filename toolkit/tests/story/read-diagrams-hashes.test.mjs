import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { planSkillCopy } from './helpers/plan-skill.mjs';
import { DRAFT, draftProject, runScript } from './helpers/draft-folder.mjs';

// read-diagrams.mjs --hashes prints the hash of each story of a scope, so a brief can be checked against the backlog.
const plan = planSkillCopy();
const hashes = (p, ...scope) => runScript(plan, p.projectDir, 'read-diagrams.mjs', ['sample', '--hashes', ...scope]);

test('prints the hash, id and Title of each story of a Feature, with the hashes source.json records', () => {
  const p = draftProject();
  assert.equal(runScript(plan, p.projectDir, 'write-diagram.mjs', ['sample', '--draft', DRAFT]).status, 0);
  const { stories } = JSON.parse(fs.readFileSync(path.join(p.sliceDir, 'source.json'), 'utf8'));

  const r = hashes(p, 'feature', 'Habit tracking', 'Streaks');

  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.stdout.trim().split(/\r?\n/), stories.map((s) => `${s.hash} ${s.id} ${s.title}`));
});

test('takes an Epic and one story as the scope', () => {
  const p = draftProject();
  const feature = hashes(p, 'feature', 'Habit tracking', 'Streaks').stdout.trim().split(/\r?\n/);
  const title = feature[0].split(' ').slice(2).join(' ');

  assert.equal(hashes(p, 'story', 'Habit tracking', 'Streaks', title).stdout.trim(), feature[0]);
  assert.ok(feature.every((line) => hashes(p, 'epic', 'Habit tracking').stdout.includes(line)));
});

test('refuses a scope with a wrong type or a wrong number of names, and one with no story', () => {
  const p = draftProject();
  for (const scope of [[], ['toString', 'x'], ['feature', 'Habit tracking'], ['epic', 'Habit tracking', 'Streaks'], ['epic', ' ']]) {
    const r = hashes(p, ...scope);
    assert.equal(r.status, 2, scope.join('|'));
    assert.match(r.stderr, /^Usage: /);
  }
  const none = hashes(p, 'epic', 'Mock epic');
  assert.equal(none.status, 1);
  assert.match(none.stderr, /no story of the backlog "sample" is in this scope/);
});
