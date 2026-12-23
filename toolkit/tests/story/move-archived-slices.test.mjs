import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { gitignoreBlock } from '../../skills/jois-story-plan/lib/skill-support/plans-files.mjs';

// "Only a reduced slice is moved", "A move never hides a file from git" and "Slices archived earlier are moved on request":
// move-archived-slices.mjs, run in mock projects under .scratch/, each a git repository of its own.
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SCRIPT = path.join(REPO, 'toolkit', 'skills', 'jois-story-plan', 'move-archived-slices.mjs');
const scratch = path.join(REPO, '.scratch');
fs.mkdirSync(scratch, { recursive: true });

const RECORD = '# Archived\n\nSee [limits](../../../../wiki/Limits.md#known).\n';

// GIT_CEILING_DIRECTORIES stops git from finding this repository above a mock project that has none of its own.
const env = { ...process.env, GIT_CEILING_DIRECTORIES: scratch };
const run = (p, ...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: p.root, encoding: 'utf8', env });
const git = (p, ...args) => {
  const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd: p.root, encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
};

const put = (p, slice, files) => {
  for (const [name, text] of Object.entries(files)) {
    const file = path.join(p.slices, slice, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
};
const reduced = { 'ARCHIVED.md': RECORD, 'source.json': '{}\n' };
const open = { 'tasks.md': '# Tasks\n', 'source.json': '{}\n' };

// A mock project with the backlog `habits` and the given slices ({ name: { file: text } }).
function project(t, slices, { repository = true } = {}) {
  const root = fs.mkdtempSync(path.join(scratch, 'move-archived-'));
  t.after(() => fs.rmSync(root, { recursive: true }));
  const p = { root, dataDir: path.join(root, '.plans'), slices: path.join(root, '.plans', 'habits', 'slices') };
  fs.mkdirSync(p.slices, { recursive: true });
  for (const [name, files] of Object.entries(slices)) put(p, name, files);
  if (repository) git(p, 'init', '-q');
  return p;
}

const commitAll = (p) => {
  git(p, 'add', '-A');
  git(p, 'commit', '-q', '-m', 'mock');
};
const ignore = (p, text) => fs.writeFileSync(path.join(p.root, '.gitignore'), text);
const block = (p) => gitignoreBlock({ dataDir: p.dataDir, root: p.root });
// The block of a version that knew no archived folder.
const oldBlock = (p) => block(p).split('\n').filter((line) => !line.includes('slices/archived/')).join('\n');
const at = (p, ...parts) => path.join(p.slices, ...parts);
const listing = (p, ...parts) => fs.readdirSync(at(p, ...parts)).sort();
const lines = (r) => r.stdout.trim().split('\n');
const MOVED = 'moved: habits/slices/streaks -> habits/slices/archived/streaks';

function succeeds(r) {
  assert.equal(r.status, 0, r.stderr);
  return r;
}

test('a reduced slice is moved, with a file of the user, and its link follows', (t) => {
  const p = project(t, { streaks: { ...reduced, 'notes.md': 'mine\n' }, reminders: open });

  const r = succeeds(run(p, 'habits', 'streaks'));

  assert.deepEqual(lines(r), [MOVED]);
  assert.deepEqual(listing(p), ['archived', 'reminders']);
  assert.deepEqual(listing(p, 'archived', 'streaks'), ['ARCHIVED.md', 'notes.md', 'source.json']);
  assert.match(fs.readFileSync(at(p, 'archived', 'streaks', 'ARCHIVED.md'), 'utf8'), /\(\.\.\/\.\.\/\.\.\/\.\.\/\.\.\/wiki\/Limits\.md#known\)/);
});

test('an open slice stays, and so does one whose delete did not finish', (t) => {
  const p = project(t, { reminders: open, streaks: { ...reduced, 'tasks.md': 'x\n', 'designs/mock.html': 'x\n' } });

  assert.deepEqual(lines(succeeds(run(p, 'habits', 'reminders'))), ['stays: reminders: it is not archived: there is no ARCHIVED.md']);
  assert.deepEqual(lines(succeeds(run(p, 'habits', 'streaks'))), ['stays: streaks: it is not reduced to its record: it still holds tasks.md, designs/']);
  assert.deepEqual(listing(p), ['reminders', 'streaks']);
});

test('a target with a file stops the move and an empty one is replaced', (t) => {
  const p = project(t, { streaks: reduced, 'archived/streaks': { 'decisions.md': 'local\n' } });

  const blocked = succeeds(run(p, 'habits', 'streaks', '--check'));
  assert.match(blocked.stdout, /^stays: streaks: .* already holds decisions\.md; nothing is merged/);
  assert.match(succeeds(run(p, 'habits', 'streaks')).stdout, /already holds decisions\.md/);
  assert.deepEqual(listing(p, 'streaks'), ['ARCHIVED.md', 'source.json']);

  fs.rmSync(at(p, 'archived', 'streaks', 'decisions.md'));
  assert.deepEqual(lines(succeeds(run(p, 'habits', 'streaks'))), [MOVED]);
});

test('two copies move nothing and both paths are named', (t) => {
  const p = project(t, { streaks: reduced, 'archived/streaks': reduced });

  const r = run(p, 'habits', 'streaks');

  assert.equal(r.status, 1);
  assert.ok(r.stderr.includes(at(p, 'streaks')) && r.stderr.includes(at(p, 'archived', 'streaks')), r.stderr);
  assert.deepEqual(listing(p, 'streaks'), ['ARCHIVED.md', 'source.json']);
});

test('a slice named "archived" stops the run', (t) => {
  const p = project(t, { streaks: reduced, archived: open });

  const r = run(p, 'habits');

  assert.equal(r.status, 1);
  assert.match(r.stderr, /is itself a slice.*Rename that slice first/);
  assert.deepEqual(listing(p), ['archived', 'streaks']);
});

test('an older .gitignore block keeps the slice where it is', (t) => {
  const p = project(t, { streaks: reduced });
  ignore(p, oldBlock(p));
  commitAll(p);

  const r = succeeds(run(p, 'habits', 'streaks'));

  assert.match(r.stdout, /^stays: streaks: git would ignore ARCHIVED\.md, source\.json in slices\/archived\/streaks\/\. Run print-gitignore\.mjs/);
  assert.deepEqual(listing(p), ['streaks']);
});

test('the present block lets a tracked and an untracked record move', (t) => {
  const p = project(t, { streaks: reduced, reminders: open });
  ignore(p, block(p));
  commitAll(p);
  put(p, 'mock-new', reduced);

  succeeds(run(p, 'habits'));

  assert.deepEqual(listing(p, 'archived'), ['mock-new', 'streaks']);
  assert.match(git(p, 'status', '--porcelain', '-uall'), /slices\/archived\/mock-new\/ARCHIVED\.md/);
});

test('a slice moves when the project ignores its whole data folder', (t) => {
  const p = project(t, { streaks: reduced });
  ignore(p, '.plans/\n');

  assert.deepEqual(lines(succeeds(run(p, 'habits', 'streaks'))), [MOVED]);
});

test('outside a git repository the git check is skipped', (t) => {
  const p = project(t, { streaks: reduced }, { repository: false });
  ignore(p, '.plans/*/slices/archived/\n');

  assert.deepEqual(lines(succeeds(run(p, 'habits', 'streaks'))), [MOVED]);
});

test('a git that fails is an error, not "not ignored"', (t) => {
  const p = project(t, { streaks: reduced });
  fs.writeFileSync(path.join(p.root, '.git', 'config'), '[broken\n');

  const r = run(p, 'habits', 'streaks');

  assert.equal(r.status, 1);
  assert.match(r.stderr, /^streaks was not moved: git failed in /);
  assert.deepEqual(listing(p), ['streaks']);
});

test('a backlog with old records: the reduced slices move and stay uncommitted, the open ones stay', (t) => {
  const names = (prefix, count) => Array.from({ length: count }, (_, i) => `${prefix}-${i + 1}`);
  const slices = Object.fromEntries([...names('done', 4).map((n) => [n, reduced]), ...names('open', 5).map((n) => [n, open])]);
  const p = project(t, slices);
  ignore(p, block(p));
  commitAll(p);
  const head = git(p, 'rev-parse', 'HEAD');

  const check = succeeds(run(p, 'habits', '--check'));
  assert.deepEqual(lines(check), [...names('done', 4).map((n) => `would move: habits/slices/${n} -> habits/slices/archived/${n}`), '5 slices are open']);
  assert.equal(git(p, 'status', '--porcelain'), '');

  const moved = succeeds(run(p, 'habits'));
  assert.deepEqual(lines(moved), [...names('done', 4).map((n) => `moved: habits/slices/${n} -> habits/slices/archived/${n}`), '5 slices are open']);
  assert.deepEqual(listing(p), ['archived', ...names('open', 5)]);
  assert.deepEqual(listing(p, 'archived'), names('done', 4));
  assert.match(git(p, 'status', '--porcelain'), /^ D \.plans\/habits\/slices\/done-1\/ARCHIVED\.md$/m);
  assert.equal(git(p, 'diff', '--cached', '--name-only'), '');
  assert.equal(git(p, 'rev-parse', 'HEAD'), head);

  assert.deepEqual(lines(succeeds(run(p, 'habits'))), ['5 slices are open', 'nothing to move']);
});

test('a slice already moved is said to be there', (t) => {
  const p = project(t, { 'archived/streaks': reduced });

  assert.deepEqual(lines(succeeds(run(p, 'habits', 'streaks'))), ['stays: streaks: it is already in slices/archived/']);
  assert.deepEqual(lines(succeeds(run(p, 'habits'))), ['nothing to move']);
});

test('a wrong call exits 2, and a missing backlog or slice exits 1', (t) => {
  const p = project(t, {});

  for (const args of [[], ['habits', 'a', 'b'], ['habits', '--force']]) assert.equal(run(p, ...args).status, 2, args.join(' '));
  assert.match(run(p, 'nowhere').stderr, /There is no backlog nowhere/);
  assert.match(run(p, 'habits', 'mock-none').stderr, /There is no slice "mock-none"/);
  assert.equal(run(p, 'habits', '../x').status, 1);
});
