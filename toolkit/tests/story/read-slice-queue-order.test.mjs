import test from 'node:test';
import assert from 'node:assert/strict';
import { isAnswered } from '../../skills/jois-story-plan/diagrams/slice-queue.js';
import { write, commit, dir, plan, repo, shared, buildWorktree, read, slice, names } from './helpers/slice-queue-repo.mjs';

// The order, the needs, the starting points and the open decisions. Every read goes through `read`, which also checks that the repository is as it was.
const TBC = {
  decisions: '| D1 | Where the mock list is kept: TBC | TBC |\n| D10 | A settled one | repo |',
  questions: '| Sort order of the list: TBC, not blocking | no |',
};

test('a chain runs the needed slice first and starts the next from its branch', () => {
  const root = shared();

  const result = read(root, { names: ['habits/search', 'habits/catalogue'] });

  assert.deepEqual(names(result), ['catalogue', 'search']);
  assert.equal(slice(result, 'catalogue').state, 'can start');
  assert.equal(slice(result, 'catalogue').startFrom, 'main');
  assert.equal(slice(result, 'search').state, 'waiting');
  assert.equal(slice(result, 'search').startFrom, 'feat/catalogue');
  assert.deepEqual(result.errors, []);
});

test('a needed slice that is not lined up leaves the slice waiting and unordered', () => {
  const root = shared();

  const result = read(root, { names: ['habits/search'] });

  assert.equal(slice(result, 'search').reason, 'waiting for habits/catalogue');
  assert.equal(slice(result, 'catalogue').requested, false);
  assert.deepEqual(result.order, []);
});

test('a slice without the line needs the user and shows its preconditions until --needs confirms them', () => {
  const root = repo();
  plan(root, 'search', { dependsOn: null, preconditions: '- catalogue is built.' });
  commit(root, 'docs: replan search');

  const before = slice(read(root, { names: ['habits'] }), 'search');
  const result = read(root, { names: ['habits'], needs: [{ slice: 'search', needs: ['catalogue'] }] });

  assert.equal(before.state, 'needs the user');
  assert.deepEqual(before.needs, { source: 'missing', names: [] });
  assert.equal(before.preconditions, '- catalogue is built.');
  assert.deepEqual(slice(result, 'search').needs, { source: '--needs', names: ['habits/catalogue'] });
  assert.equal(slice(result, 'search').startFrom, 'feat/catalogue');
});

test('an empty --needs says the slice needs nothing', () => {
  const root = repo();
  plan(root, 'search', { dependsOn: null });
  commit(root, 'docs: replan search');

  const result = read(root, { names: ['habits/search'], needs: [{ slice: 'habits/search', needs: [] }] });

  assert.equal(slice(result, 'search').state, 'can start');
});

test('a TBC decision or open question needs the user', () => {
  const root = repo();
  plan(root, 'export', TBC);
  commit(root, 'docs: replan export');

  const found = slice(read(root, { names: ['habits/export'] }), 'export');

  assert.equal(found.state, 'needs the user');
  assert.deepEqual(found.openDecisions.map((d) => [d.kind, d.id, d.answerPrefix]), [
    ['design', 'D1', 'D1'],
    ['question', null, 'Sort order of the list: TBC, not blocking'],
  ]);
});

test('answers in decisions.md of the build worktree close the TBC rows', () => {
  const root = repo();
  plan(root, 'export', TBC);
  commit(root, 'docs: replan export');
  const worktree = buildWorktree(root, '-b', 'feat/export');
  write(worktree, `${dir('export')}/decisions.md`, [
    '- take-it-away: D1: where is it kept? | a or b | a | answered by the user before the run',
    '- take-it-away: Sort order of the list: TBC, not blocking | name or date | name | answered by the user before the run',
  ].join('\n'));

  const found = slice(read(root, { names: ['habits/export'] }), 'export');

  assert.equal(found.state, 'can start');
  assert.deepEqual(found.openDecisions, []);
});

test('an answer for D10 does not answer D1', () => {
  assert.equal(isAnswered({ answerPrefix: 'D1' }, ['D10: another']), false);
});

test('a cycle stops the run and is named', () => {
  const root = repo();
  plan(root, 'catalogue', { dependsOn: 'search' });
  commit(root, 'docs: replan catalogue');

  const result = read(root, { names: ['habits'] });

  assert.equal(result.errors[0].kind, 'cycle');
  assert.match(result.errors[0].message, /habits\/catalogue needs habits\/search needs habits\/catalogue/);
  assert.deepEqual(result.order, []);
});

test('two needs without a shared branch are a conflict that names the slices to link', () => {
  const root = repo();
  plan(root, 'search', { dependsOn: 'catalogue, export' });
  commit(root, 'docs: replan search');

  const result = read(root, { names: ['habits'] });
  const linked = read(root, { names: ['habits'], needs: [{ slice: 'export', needs: ['catalogue'] }] });

  assert.deepEqual(result.conflicts, [{ slice: 'habits/search', needs: ['habits/catalogue', 'habits/export'] }]);
  assert.equal(slice(result, 'search').startFrom, null);
  assert.deepEqual(linked.conflicts, []);
  assert.equal(slice(linked, 'search').startFrom, 'feat/export');
});

test('independent slices whose task lists name the same file are listed', () => {
  const root = shared();

  const result = read(root, { names: ['habits'] });

  assert.deepEqual(result.overlaps, [{ slices: ['habits/catalogue', 'habits/export'], paths: ['src/list.ts'] }]);
});
