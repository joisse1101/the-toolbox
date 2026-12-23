import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { git, write, commit, dir, tasks, record, archive, onBranch, repo, shared, buildWorktree, working, read, slice, names } from './helpers/slice-queue-repo.mjs';

// "How a state is decided": each row of the table. Every read goes through `read`, which also checks that the repository is as it was.
test('a slice archived on the default branch is merged and its dependents start from there', () => {
  const root = repo();
  archive(root, 'catalogue');

  const result = read(root, { names: ['habits'] });

  assert.equal(slice(result, 'catalogue').state, 'merged');
  assert.equal(slice(result, 'search').state, 'can start');
  assert.equal(slice(result, 'search').startFrom, 'main');
  assert.deepEqual(names(result), ['export', 'search']);
});

test('a ready stack lists each slice with its base and facts, lowest branch first', () => {
  const root = shared('stack');

  const result = read(root, { names: ['habits'] });

  assert.equal(slice(result, 'catalogue').state, 'ready');
  assert.equal(slice(result, 'catalogue').branch, 'feat/catalogue', 'the lowest branch that holds the record');
  assert.deepEqual(result.readyStack, ['feat/catalogue', 'feat/search']);
  assert.equal(slice(result, 'catalogue').ready.base, 'main');
  const { ready } = slice(result, 'search');
  assert.equal(ready.base, 'feat/catalogue');
  assert.equal(ready.movedAfterTest, false);
  assert.match(ready.testedCommit, /^[0-9a-f]{40}$/);
  assert.deepEqual(ready.validation, { run: 'full', claims: '3 met, 0 not met, 0 could not test' });
  assert.deepEqual(ready.knownLimits, ['A mock limit.']);
  assert.deepEqual(ready.decisions, ['run: mock question | a or b | a | mock reason']);
  assert.deepEqual(names(result), ['export']);
});

test('a slice finished on a branch with another name is ready on that branch', () => {
  const root = repo('catalogue');
  git(root, 'branch', '-m', 'feat/catalogue', 'mock-work');

  const result = read(root, { names: ['habits/search'] });

  assert.equal(slice(result, 'catalogue').state, 'ready');
  assert.equal(slice(result, 'search').startFrom, 'mock-work');
});

test('a ready branch moved after its tests stays ready and says so', () => {
  const root = repo('catalogue');
  const tested = git(root, 'rev-parse', 'feat/catalogue~1');
  git(root, 'switch', '-q', 'feat/catalogue');
  write(root, `${dir('catalogue')}/ARCHIVED.md`, record('0'.repeat(40)));
  commit(root, 'docs: record a commit that was rebased away');
  git(root, 'switch', '-q', 'main');

  const moved = slice(read(root, { names: ['habits/catalogue'] }), 'catalogue');

  assert.equal(moved.state, 'ready');
  assert.equal(moved.ready.movedAfterTest, true);
  assert.notEqual(moved.ready.testedCommit, tested);
});

test('a wip tip on the slice branch is never ready', () => {
  const root = repo('catalogue');
  git(root, 'switch', '-q', 'feat/catalogue');
  commit(root, 'chore(catalogue): wip, run stopped at archive');
  git(root, 'switch', '-q', 'main');

  const result = read(root, { names: ['habits'] });

  assert.equal(slice(result, 'catalogue').state, 'blocked');
  assert.match(slice(result, 'catalogue').reason, /wip commit/);
  assert.equal(slice(result, 'search').state, 'waiting');
  assert.deepEqual(result.readyStack, []);
});

test('a working session in the build worktree on the slice branch is being built', () => {
  const root = repo();
  const worktree = buildWorktree(root, '-b', 'feat/catalogue');
  const listSessions = working(path.join(worktree, 'src').replace(/\\/g, '/'));

  const result = read(root, { names: ['habits'], listSessions });

  assert.equal(slice(result, 'catalogue').state, 'being built');
  assert.equal(result.buildWorktree.working, true);
  assert.equal(result.buildWorktree.slice, 'habits/catalogue');
  assert.deepEqual(names(result), ['export']);
});

test('a session in the main checkout does not count as one of the build worktree', () => {
  const root = repo();
  buildWorktree(root, '-b', 'feat/catalogue');

  const result = read(root, { names: ['habits/catalogue'], listSessions: working(root) });

  assert.equal(slice(result, 'catalogue').state, 'can start');
});

test('a slice branch checked out in another worktree is built elsewhere', () => {
  const root = repo();
  git(root, 'worktree', 'add', '-q', '-b', 'feat/catalogue', '.trees/mine');

  const result = read(root, { names: ['habits'] });

  assert.equal(slice(result, 'catalogue').state, 'built elsewhere');
  assert.equal(slice(result, 'search').state, 'waiting');
  assert.deepEqual(names(result), ['export']);
});

test('another branch with more ticked tasks is built elsewhere', () => {
  const root = repo();
  onBranch(root, 'mock-work', { [`${dir('catalogue')}/tasks.md`]: tasks(true) });

  const result = read(root, { names: ['habits/catalogue'] });

  assert.equal(slice(result, 'catalogue').state, 'built elsewhere');
  assert.match(slice(result, 'catalogue').reason, /mock-work holds more ticked tasks \(1\)/);
});

test('a reason file in the build worktree means blocked, and the slice stays in the order to be retried', () => {
  const root = repo();
  const worktree = buildWorktree(root);
  write(worktree, '.scratch/slice-queue/habits--catalogue.txt', 'Blocked at apply: which mock store?\n');

  const result = read(root, { names: ['habits'] });

  assert.equal(slice(result, 'catalogue').state, 'blocked');
  assert.equal(slice(result, 'catalogue').reason, 'Blocked at apply: which mock store?');
  assert.deepEqual(names(result), ['catalogue', 'export', 'search']);
  assert.deepEqual(result.buildWorktree.uncommitted, []);
});

test('an empty reason file does not block a slice', () => {
  const root = repo();
  const worktree = buildWorktree(root);
  write(worktree, '.scratch/slice-queue/habits--catalogue.txt', '\n');

  const result = read(root, { names: ['habits'] });

  assert.equal(slice(result, 'catalogue').state, 'can start');
});

test('uncommitted edits in the build worktree put that slice first, and it is not built elsewhere', () => {
  const root = repo();
  const worktree = buildWorktree(root, '-b', 'feat/export');
  write(worktree, 'src/half.ts', 'half');

  const result = read(root, { names: ['habits/catalogue'] });

  assert.equal(slice(result, 'export').state, 'can start');
  assert.equal(slice(result, 'export').uncommittedInBuildWorktree, true);
  assert.deepEqual(result.buildWorktree.uncommitted, ['src/half.ts']);
  assert.deepEqual(names(result), ['export', 'catalogue']);
});

// Moves a slice's folder to slices/archived/ on the current branch and commits.
function move(root, name) {
  fs.mkdirSync(path.join(root, dir('archived')), { recursive: true });
  git(root, 'mv', dir(name), dir(`archived/${name}`));
  commit(root, `docs(wiki): move habits/${name}`);
}

test('a slice moved to the archived folder on the default branch is merged', () => {
  const root = repo();
  archive(root, 'catalogue');
  move(root, 'catalogue');

  const result = read(root, { names: ['habits'] });

  assert.deepEqual(result.errors, []);
  assert.equal(slice(result, 'catalogue').state, 'merged');
  assert.deepEqual(result.slices.map((s) => s.slice).sort(), ['catalogue', 'export', 'search']);
  assert.deepEqual(names(result), ['export', 'search']);
});

test('a record moved only on the build branch is one slice, ready on that branch', () => {
  const root = repo('catalogue');
  git(root, 'switch', '-q', 'feat/catalogue');
  move(root, 'catalogue');
  git(root, 'switch', '-q', 'main');

  const result = read(root, { names: ['habits'] });

  assert.deepEqual(result.errors, []);
  assert.equal(slice(result, 'catalogue').state, 'ready');
  assert.equal(slice(result, 'catalogue').branch, 'feat/catalogue');
  assert.deepEqual(slice(result, 'catalogue').ready.validation, { run: 'full', claims: '3 met, 0 not met, 0 could not test' });
  assert.equal(slice(result, 'search').startFrom, 'feat/catalogue');
  assert.equal(result.slices.length, 3);
});

test('a need on a moved slice is met', () => {
  const root = repo();
  archive(root, 'catalogue');
  move(root, 'catalogue');

  const result = read(root, { names: ['habits/search'] });

  assert.deepEqual(result.errors, []);
  assert.deepEqual(slice(result, 'search').needs.names, ['habits/catalogue']);
  assert.equal(slice(result, 'search').state, 'can start');
  assert.deepEqual(names(result), ['search']);
});

test('a branch that holds a slice in both places is an error that names both paths', () => {
  const root = repo('catalogue');
  onBranch(root, 'mock-work', { [`${dir('archived/search')}/ARCHIVED.md`]: record('0'.repeat(40)) });

  const result = read(root, { names: ['habits'] });

  assert.deepEqual(result.errors.map((e) => e.kind), ['two-copies']);
  assert.ok(result.errors[0].message.includes(`${dir('search')} and ${dir('archived/search')}, on: mock-work.`), result.errors[0].message);
  assert.equal(slice(result, 'search').state, 'blocked');
  assert.deepEqual(result.order, []);
});

test('two copies of a slice that was not asked for are a warning, and the order is still given', () => {
  const root = repo('catalogue');
  onBranch(root, 'mock-work', { [`${dir('archived/search')}/ARCHIVED.md`]: record('0'.repeat(40)) });

  const result = read(root, { names: ['habits/export'] });

  assert.deepEqual(result.errors, []);
  assert.equal(result.warnings.length, 1);
  assert.ok(result.warnings[0].includes(`${dir('search')} and ${dir('archived/search')}, on: mock-work.`), result.warnings[0]);
  assert.deepEqual(names(result), ['export']);
});

test('two copies of a needed slice are an error, also when the need is ready', () => {
  const root = repo('catalogue');
  onBranch(root, 'mock-work', { [`${dir('archived/catalogue')}/ARCHIVED.md`]: record('0'.repeat(40)) });

  const result = read(root, { names: ['habits/search'] });

  assert.deepEqual(result.errors.map((e) => e.kind), ['two-copies']);
  assert.deepEqual(result.order, []);
});

test('two copies on the default branch are not read as merged', () => {
  const root = repo();
  write(root, `${dir('archived/catalogue')}/ARCHIVED.md`, record('0'.repeat(40)));
  commit(root, 'docs: a bad merge');

  const result = read(root, { names: ['habits/catalogue'] });

  assert.deepEqual(result.errors.map((e) => e.kind), ['two-copies']);
  assert.equal(slice(result, 'catalogue').state, 'blocked');
});

test('two copies in the working folder are an error', () => {
  const root = repo();
  write(root, `${dir('archived/export')}/ARCHIVED.md`, record('0'.repeat(40)));

  const result = read(root, { names: ['habits'] });

  assert.deepEqual(result.errors.map((e) => e.kind), ['two-copies']);
  assert.match(result.errors[0].message, /on: the working folder\./);
});
