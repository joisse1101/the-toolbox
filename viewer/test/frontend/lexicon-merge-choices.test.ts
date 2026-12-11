import test from 'node:test';
import assert from 'node:assert/strict';
import type { MergeConflict } from '#shared/lexicon/lexicon-merge.ts';
import { choicesToSend, choose, isSettled, unchosen } from '#frontend/src/tools/backlog/features/lexicon/merge-choices.ts';

const version = (index: number, definition: string, sources: string[]) => ({
  index, fields: { name: 'Role', partOf: '', definition, avoid: [], notes: '' }, sources,
});
const conflict = (key: string, name: string): MergeConflict => ({
  key, name, versions: [version(0, 'A set of permissions.', ['iam']), version(1, 'A job title.', ['reports'])],
});
const conflicts = [conflict('role', 'Role'), conflict('team', 'Team')];

test('a plan with no conflict is settled with no choice', () => {
  assert.equal(isSettled([], {}), true);
  assert.deepEqual(choicesToSend([], {}), {});
});

test('nothing is settled until every conflict has a choice', () => {
  assert.equal(isSettled(conflicts, {}), false);
  assert.equal(isSettled(conflicts, choose({}, 'role', 0)), false);
  assert.equal(isSettled(conflicts, choose(choose({}, 'role', 0), 'team', 1)), true);
});

test('unchosen lists the conflicts without a choice, in the plan order', () => {
  assert.deepEqual(unchosen(conflicts, choose({}, 'team', 0)).map((c) => c.name), ['Role']);
});

test('the first version, index 0, counts as a choice', () => {
  assert.equal(isSettled([conflicts[0]], { role: 0 }), true);
});

test('a version that does not exist is not a choice', () => {
  assert.equal(isSettled([conflicts[0]], { role: 2 }), false);
  assert.equal(isSettled([conflicts[0]], { role: -1 }), false);
});

test('choose changes a choice without changing the choices it was given', () => {
  const before = { role: 0 };
  const after = choose(before, 'role', 1);
  assert.deepEqual(before, { role: 0 });
  assert.deepEqual(after, { role: 1 });
});

test('a key that is only on the prototype is not a choice', () => {
  const odd = [conflict('constructor', 'constructor')];
  assert.equal(isSettled(odd, {}), false);
});

test('choicesToSend keeps one choice per conflict of the plan and drops a left-over one', () => {
  assert.deepEqual(choicesToSend(conflicts, { role: 1, team: 0, gone: 0 }), { role: 1, team: 0 });
});
