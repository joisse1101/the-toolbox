import test from 'node:test';
import assert from 'node:assert/strict';
import { git, write, commit, buildWorktree, working } from './helpers/slice-queue-repo.mjs';
import { changeRepo, propose, files, archived, commitOn, buildOn, buildTreeOn, read, change, kinds } from './helpers/change-queue-repo.mjs';

// The state of each change, the order, the starting points and the errors that stop.

test('a change is merged when the default branch holds it archived', () => {
  const root = changeRepo();
  for (const [file, text] of Object.entries(files('add-a', { at: archived('add-a') }))) write(root, file, text);
  commit(root, 'feat: merge add-a');

  const result = read(root, { names: ['add-a'] });

  assert.equal(change(result, 'add-a').state, 'merged');
  assert.deepEqual(result.order, []);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(read(root).changes, []);
});

test('a change archived on its branch is ready', () => {
  const root = changeRepo();
  buildOn(root, 'add-a');

  const result = read(root, { names: ['add-a'] });

  assert.equal(change(result, 'add-a').state, 'ready');
  assert.deepEqual(result.readyStack, ['feat/add-a']);
  assert.deepEqual(result.order, []);
});

test('a change is being built while a session works in the build worktree on its branch', () => {
  const root = changeRepo();
  commitOn(root, 'feat/add-a', files('add-a'));
  const tree = buildTreeOn(root, 'feat/add-a');

  const result = read(root, { names: ['add-a'], listSessions: working(tree) });

  assert.equal(change(result, 'add-a').state, 'being built');
  assert.equal(result.buildWorktree.change, 'add-a');
  assert.deepEqual(result.order, []);
});

test('a change whose branch another worktree holds is built elsewhere, and its dependent is not started', () => {
  const root = changeRepo();
  commitOn(root, 'feat/add-a', files('add-a'));
  propose(root, 'add-b', { needs: 'add-a' });
  git(root, 'worktree', 'add', '-q', '.trees/other', 'feat/add-a');

  const result = read(root, { names: ['add-a', 'add-b'] });

  assert.equal(change(result, 'add-a').state, 'built elsewhere');
  assert.equal(change(result, 'add-b').state, 'waiting');
  assert.deepEqual(result.order, []);
  assert.deepEqual(result.errors, []);
});

test('a reason file with text blocks a change, and an empty one does not', () => {
  const root = changeRepo();
  propose(root, 'add-a');
  propose(root, 'add-b');
  const tree = buildWorktree(root);
  write(tree, '.scratch/change-queue/add-a.txt', 'Blocked at apply: which mock?\n');
  write(tree, '.scratch/change-queue/add-b.txt', '');

  const result = read(root, { names: ['add-a', 'add-b'] });

  assert.equal(change(result, 'add-a').state, 'blocked');
  assert.equal(change(result, 'add-a').reason, 'Blocked at apply: which mock?');
  assert.equal(change(result, 'add-b').state, 'can start');
  assert.deepEqual(result.order, ['add-a', 'add-b']);
});

test('a change archived under a wip commit is blocked, shows the commit and is not started', () => {
  const root = changeRepo();
  buildOn(root, 'add-a', { subject: 'chore(add-a): wip, run stopped at archive' });

  const result = read(root, { names: ['add-a'] });

  assert.equal(change(result, 'add-a').state, 'blocked');
  assert.match(change(result, 'add-a').reason, /finish it there with a commit/);
  assert.match(change(result, 'add-a').wip, /^[0-9a-f]+ chore\(add-a\): wip, run stopped at archive$/);
  assert.deepEqual(result.order, []);
  assert.deepEqual(result.readyStack, []);
});

test('without names a change that needs an unbuilt one is waiting, and others can start', () => {
  const root = changeRepo();
  propose(root, 'add-a');
  propose(root, 'add-b', { needs: 'add-a' });

  const result = read(root);

  assert.equal(change(result, 'add-a').state, 'can start');
  assert.equal(change(result, 'add-b').state, 'waiting');
  assert.equal(change(result, 'add-b').reason, 'waiting for add-a');
  assert.deepEqual(result.order, ['add-a', 'add-b']);
  assert.deepEqual(result.errors, []);
});

test('a dependency typed last is built first, and its dependent starts from its branch', () => {
  const root = changeRepo();
  propose(root, 'add-a');
  propose(root, 'add-b', { needs: 'add-a' });

  const result = read(root, { names: ['add-b', 'add-a'] });

  assert.deepEqual(result.order, ['add-a', 'add-b']);
  assert.equal(change(result, 'add-a').startFrom, 'main');
  assert.equal(change(result, 'add-b').startFrom, 'feat/add-a');
});

test('a need that is ready and not named is met and is the starting point', () => {
  const root = changeRepo();
  buildOn(root, 'add-a');
  propose(root, 'add-b', { needs: 'add-a' });

  const result = read(root, { names: ['add-b'] });

  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.order, ['add-b']);
  assert.equal(change(result, 'add-b').startFrom, 'feat/add-a');
  assert.equal(change(result, 'add-a').requested, false);
});

test('a stack of two ready changes lists the lower branch first', () => {
  const root = changeRepo();
  buildOn(root, 'add-a');
  buildOn(root, 'add-b', { from: 'feat/add-a', needs: 'add-a' });

  const result = read(root, { names: ['add-b', 'add-a'] });

  assert.deepEqual(result.readyStack, ['feat/add-a', 'feat/add-b']);
  assert.equal(change(result, 'add-b').ready.base, 'feat/add-a');
  assert.equal(change(result, 'add-a').ready.base, 'main');
  assert.deepEqual(change(result, 'add-b').ready.commits.map((c) => c.replace(/^\w+ /, '')), ['feat: build add-b']);
});

test('add-a is not found in the archive of re-add-a', () => {
  const root = changeRepo();
  for (const [file, text] of Object.entries(files('re-add-a', { at: archived('re-add-a') }))) write(root, file, text);
  commit(root, 'feat: merge re-add-a');
  propose(root, 'add-a');

  const result = read(root, { names: ['add-a', 're-add-a'] });

  assert.equal(change(result, 'add-a').state, 'can start');
  assert.equal(change(result, 're-add-a').state, 'merged');
});

test('a name that is no change or no kebab-case name is unknown', () => {
  const root = changeRepo();
  propose(root, 'add-a');

  const result = read(root, { names: ['add-a', 'add-none', '../x', 'archive'] });

  assert.deepEqual(kinds(result), ['unknown', 'unknown', 'unknown']);
  assert.deepEqual(result.order, []);
});

test('changes that need each other are a cycle', () => {
  const root = changeRepo();
  propose(root, 'add-a', { needs: 'add-b' });
  propose(root, 'add-b', { needs: 'add-a' });

  const result = read(root, { names: ['add-a', 'add-b'] });

  assert.deepEqual(kinds(result), ['cycle']);
  assert.match(result.errors[0].message, /add-a needs add-b needs add-a/);
  assert.deepEqual(result.order, []);
});

test('a need that is not named, merged or ready is unmet and both are named', () => {
  const root = changeRepo();
  propose(root, 'add-a');
  propose(root, 'add-b', { needs: 'add-a' });

  const result = read(root, { names: ['add-b'] });

  assert.deepEqual(kinds(result), ['unmet']);
  assert.match(result.errors[0].message, /add-b depends on add-a/);
  assert.deepEqual(result.order, []);
});

test('without names only a need that does not exist is unmet', () => {
  const root = changeRepo();
  propose(root, 'add-b', { needs: 'add-none' });

  assert.deepEqual(kinds(read(root)), ['unmet']);
});

test('two unrelated needs that no one branch holds are a conflict', () => {
  const root = changeRepo();
  propose(root, 'add-a');
  propose(root, 'add-b');
  propose(root, 'add-c', { needs: 'add-a, add-b' });

  const result = read(root, { names: ['add-a', 'add-b', 'add-c'] });

  assert.deepEqual(kinds(result), ['conflict']);
  assert.match(result.errors[0].message, /add-c needs.*add-a, add-b/);
  assert.deepEqual(result.order, []);
});

test('a branch of the change that does not hold it is foreign', () => {
  const root = changeRepo();
  commitOn(root, 'feat/add-a', { 'src/mock.txt': 'mock' });
  propose(root, 'add-a');

  const result = read(root, { names: ['add-a'] });

  assert.deepEqual(kinds(result), ['foreign-branch']);
  assert.deepEqual(result.order, []);
});

test('a repository without main or master has no default branch', () => {
  const root = changeRepo();
  git(root, 'branch', '-m', 'mock-trunk');

  assert.deepEqual(kinds(read(root)), ['no-default-branch']);
});

test('a branch without the change whose tip the default branch holds counts as new, whatever its subject says', () => {
  const root = changeRepo();
  write(root, 'src/mock.txt', 'mock');
  commit(root, 'chore: wip mock');
  git(root, 'branch', 'feat/add-a');
  commit(root, 'chore: later');
  propose(root, 'add-a');

  const result = read(root, { names: ['add-a'] });

  assert.deepEqual(result.errors, []);
  assert.equal(change(result, 'add-a').state, 'can start');
  assert.equal(change(result, 'add-a').branchExists, true);
  assert.equal(change(result, 'add-a').onBranch, false);
  assert.equal(change(result, 'add-a').wip, null);
  assert.deepEqual(result.order, ['add-a']);
});

test('a branch without the change at the tip of a needed branch counts as new, also under a wip subject', () => {
  for (const [subject, state] of [['feat: build add-a', 'can start'], ['chore(add-a): wip, run stopped at apply', 'waiting']]) {
    const root = changeRepo();
    buildOn(root, 'add-a', { subject });
    git(root, 'branch', 'feat/add-b', 'feat/add-a');
    propose(root, 'add-b', { needs: 'add-a' });

    const result = read(root);

    assert.deepEqual(result.errors, []);
    assert.equal(change(result, 'add-b').state, state);
    assert.equal(change(result, 'add-b').branchExists, true);
    assert.equal(change(result, 'add-b').onBranch, false);
    assert.equal(change(result, 'add-b').wip, null);
  }
});

test('a leftover copy that is not committed in the build worktree puts its change first', () => {
  const root = changeRepo();
  propose(root, 'add-a');
  propose(root, 'add-b');
  git(root, 'branch', 'feat/add-b');
  const tree = buildTreeOn(root, 'feat/add-b');
  propose(tree, 'add-b');

  const result = read(root, { names: ['add-a', 'add-b'] });

  assert.deepEqual(result.errors, []);
  assert.equal(result.buildWorktree.change, 'add-b');
  assert.equal(change(result, 'add-b').state, 'can start');
  assert.deepEqual(result.order, ['add-b', 'add-a']);
});
