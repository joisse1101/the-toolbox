import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { formatQueue, parseArgs, neededChanges } from '../../skills/jois-story-plan/read-change-queue.mjs';
import { git, write, commit, snapshot } from './helpers/slice-queue-repo.mjs';
import { changeRepo, propose, files, folder, archived, commitOn, buildOn, buildTreeOn, read, change } from './helpers/change-queue-repo.mjs';

// The facts of the check message and the ready list, and the command line.
const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'skills', 'jois-story-plan', 'read-change-queue.mjs');

test('the Depends on lines of a proposal are read with CRLF, and none or no line means nothing', () => {
  assert.deepEqual(neededChanges('# P\r\n\r\nDepends on: add-a, add-b\r\n'), ['add-a', 'add-b']);
  assert.deepEqual(neededChanges('# P\n\nDepends on: none\n'), []);
  assert.deepEqual(neededChanges('# P\n'), []);
});

test('the needs of a change on its branch come from the branch, not the current folder', () => {
  const root = changeRepo();
  propose(root, 'add-a');
  commitOn(root, 'feat/add-b', files('add-b', { needs: 'add-a' }));
  propose(root, 'add-b');

  const result = read(root, { names: ['add-a', 'add-b'] });

  assert.deepEqual(change(result, 'add-b').needs, ['add-a']);
  assert.equal(change(result, 'add-b').onBranch, true);
  assert.deepEqual(change(result, 'add-b').missingFromBranch, []);
});

test('the change with uncommitted edits in the build worktree comes first', () => {
  const root = changeRepo();
  propose(root, 'add-a');
  commitOn(root, 'feat/add-b', files('add-b'));
  write(buildTreeOn(root, 'feat/add-b'), 'src/mock.txt', 'mock');

  const result = read(root, { names: ['add-a', 'add-b'] });

  assert.deepEqual(result.order, ['add-b', 'add-a']);
  assert.deepEqual(result.buildWorktree.uncommitted, ['src/mock.txt']);
});

test('independent changes with delta specs for one capability are named, dependent ones are not', () => {
  const root = changeRepo();
  propose(root, 'add-a', { capabilities: ['login', 'mock-only'] });
  commitOn(root, 'feat/add-b', files('add-b', { capabilities: ['login'] }));
  propose(root, 'add-c', { needs: 'add-a', capabilities: ['login'] });

  const result = read(root, { names: ['add-a', 'add-b', 'add-c'] });

  assert.deepEqual(result.sharedCapabilities, [
    { changes: ['add-a', 'add-b'], capabilities: ['login'] },
    { changes: ['add-b', 'add-c'], capabilities: ['login'] },
  ]);
});

test('a copy that differs from the branch names its files, and line endings alone do not count', () => {
  const root = changeRepo();
  commitOn(root, 'feat/add-a', files('add-a'));
  propose(root, 'add-a');
  const proposal = path.join(root, folder('add-a'), 'proposal.md');
  fs.writeFileSync(proposal, fs.readFileSync(proposal, 'utf8').replace(/\n/g, '\r\n'));

  const same = change(read(root), 'add-a').copy;
  write(root, `${folder('add-a')}/tasks.md`, '- [ ] 1.1 Edited\n');
  write(root, `${folder('add-a')}/notes.local`, 'mock');
  const edited = change(read(root), 'add-a').copy;

  assert.deepEqual(same, { exists: true, differs: [] });
  assert.deepEqual(edited, { exists: true, differs: ['notes.local', 'tasks.md'] });
});

test('the checkout facts leave out the change folders and count the commits the default branch lacks', () => {
  const root = changeRepo();
  git(root, 'switch', '-q', '-c', 'mock-work');
  write(root, 'src/mock.txt', 'mock');
  commit(root, 'feat: mock');
  write(root, 'src/mock.txt', 'edited');
  propose(root, 'add-a');

  const result = read(root);

  assert.deepEqual(result.userCheckout, { branch: 'mock-work', uncommitted: ['src/mock.txt'], commitsNotOnDefault: 1 });
});

test('a ready change shows its base, commits and decisions', () => {
  const root = changeRepo();
  buildOn(root, 'add-a', { extra: { [`${archived('add-a')}/decisions.md`]: '- run: mock | a or b | a | mock\r\n- none\r\n' } });

  const { ready } = change(read(root), 'add-a');

  assert.equal(ready.base, 'main');
  assert.equal(ready.commits.length, 1);
  assert.match(ready.commits[0], /^[0-9a-f]+ feat: build add-a$/);
  assert.deepEqual(ready.decisions, ['run: mock | a or b | a | mock']);
});

test('a project in a subfolder of the repository is read from that folder', () => {
  const root = changeRepo();
  commitOn(root, 'feat/add-a', files('add-a', { at: `app/${archived('add-a')}` }));
  write(root, `app/${folder('add-b')}/proposal.md`, 'Depends on: add-a\n');

  const result = read(path.join(root, 'app'), { names: ['add-b'] });

  assert.equal(result.openspecFolder, 'app/openspec');
  assert.equal(change(result, 'add-a').state, 'ready');
  assert.deepEqual(result.order, ['add-b']);
});

test('the script writes nothing', () => {
  const root = changeRepo();
  buildOn(root, 'add-a');
  commitOn(root, 'feat/add-b', files('add-b'));
  propose(root, 'add-b');
  write(buildTreeOn(root, 'feat/add-b'), 'src/mock.txt', 'mock');
  const before = snapshot(root);

  const run = spawnSync(process.execPath, [SCRIPT, '--json'], { cwd: root, encoding: 'utf8', env: { ...process.env, SLICE_QUEUE_CLAUDE: path.join(root, 'no-such-claude') } });

  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(snapshot(root), before);
});

test('the command line prints text or JSON, exits 1 on an error that stops and 2 on a wrong call', () => {
  const root = changeRepo();
  propose(root, 'add-a');
  propose(root, 'add-b');
  const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: root, encoding: 'utf8', env: { ...process.env, SLICE_QUEUE_CLAUDE: path.join(root, 'no-such-claude') } });

  const all = run();
  const json = run('add-b', '--json');
  const unknown = run('add-none');
  const wrong = run('--mock');

  assert.equal(all.status, 0, all.stderr);
  assert.match(all.stdout, /run order: add-a, add-b/);
  assert.equal(json.status, 0, json.stderr);
  assert.deepEqual(JSON.parse(json.stdout).order, ['add-b']);
  assert.equal(unknown.status, 1);
  assert.match(unknown.stdout, /error: There is no change named "add-none"/);
  assert.equal(wrong.status, 2);
  assert.match(wrong.stderr, /Usage:/);
});

test('the arguments are names, once each, and --json', () => {
  assert.deepEqual(parseArgs(['add-a', '--json', 'add-a']), { names: ['add-a'], json: true });
  assert.equal(parseArgs(['-x']), null);
});

test('the text names the copy, the shared specs and what the build does not contain', () => {
  const root = changeRepo();
  commitOn(root, 'feat/add-a', files('add-a', { capabilities: ['login'] }));
  propose(root, 'add-a');
  write(root, `${folder('add-a')}/tasks.md`, 'edited\n');
  propose(root, 'add-b', { capabilities: ['login'] });
  write(root, 'src/mock.txt', 'mock');

  const text = formatQueue(read(root));

  assert.match(text, /your copy differs from the branch: tasks\.md/);
  assert.match(text, /add-a and add-b change the same specs, a likely merge conflict: login/);
  assert.match(text, /uncommitted in your checkout, not part of the build: src\/mock\.txt/);
});

// A change whose proposal the default branch already holds, as after a merged proposal.
function mergeProposal(root, name, options) {
  propose(root, name, options);
  git(root, 'add', '--', folder(name));
  git(root, 'commit', '-q', '-m', `docs: propose ${name}`);
}

test('a change the default branch already holds is on its starting point, and one with its own branch is not', () => {
  const root = changeRepo();
  mergeProposal(root, 'add-a');
  mergeProposal(root, 'add-b');
  git(root, 'branch', 'feat/add-b');
  propose(root, 'add-c');

  const result = read(root, { names: ['add-a', 'add-b', 'add-c'] });

  assert.equal(change(result, 'add-a').onStart, true);
  assert.equal(change(result, 'add-b').onStart, false);
  assert.equal(change(result, 'add-b').onBranch, true);
  assert.equal(change(result, 'add-c').onStart, false);
});

test('a copy that differs from the starting point names its files', () => {
  const root = changeRepo();
  mergeProposal(root, 'add-a');
  write(root, `${folder('add-a')}/tasks.md`, '- [ ] 1.1 Edited\n');

  const { copy } = change(read(root, { names: ['add-a'] }), 'add-a');

  assert.deepEqual(copy, { exists: true, differs: ['tasks.md'] });
});

test('a change only the default branch holds is found by name and without names', () => {
  const root = changeRepo();
  commitOn(root, 'mock-other', files('add-a', { capabilities: ['login'] }));
  git(root, 'switch', '-q', '-c', 'mock-old', 'main');
  git(root, 'branch', '-f', 'main', 'mock-other');

  for (const names of [['add-a'], []]) {
    const result = read(root, { names });

    assert.deepEqual(result.errors, []);
    assert.deepEqual(result.order, ['add-a']);
    assert.equal(change(result, 'add-a').onStart, true);
    assert.deepEqual(change(result, 'add-a').copy, { exists: false, differs: [] });
  }
});

test('a need that only the default branch holds is found, and the dependent starts on a branch still to be made', () => {
  const root = changeRepo();
  mergeProposal(root, 'add-a');
  mergeProposal(root, 'add-b', { needs: 'add-a', capabilities: ['login'] });
  git(root, 'switch', '-q', '-c', 'mock-old', 'main~2');

  const result = read(root, { names: ['add-a', 'add-b'] });

  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.order, ['add-a', 'add-b']);
  assert.deepEqual(change(result, 'add-b').needs, ['add-a']);
  assert.equal(change(result, 'add-b').startFrom, 'feat/add-a');
  assert.equal(change(result, 'add-b').onStart, true);
});
