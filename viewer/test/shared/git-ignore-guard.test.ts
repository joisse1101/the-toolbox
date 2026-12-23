import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { appendIgnoreLine, checkIgnored, ensureIgnored } from '../../shared/skill-support/git-ignore-guard.ts';

// Throwaway repos live in the OS temp folder: git ignores .scratch/ in this repo, which would break the checks.
const roots: string[] = [];
after(() => {
  for (const root of roots) fs.rmSync(root, { recursive: true, force: true });
});

function git(cwd: string, ...args: string[]) {
  const run = spawnSync('git', ['-c', 'user.name=testuser', '-c', 'user.email=testuser@example.com', ...args], { cwd, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
}

function tempRoot(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ignore-guard-'));
  roots.push(root);
  return root;
}

function makeRepo(): string {
  const root = tempRoot();
  git(root, 'init', '-q');
  return root;
}

const read = (file: string) => fs.readFileSync(file, 'utf8');

test('adds the root-relative line and creates .gitignore when the file is not ignored', () => {
  const repo = makeRepo();
  const file = path.join(repo, 'designs.json');
  fs.writeFileSync(file, '{}');
  assert.equal(checkIgnored(file), 'not-ignored');
  assert.deepEqual(ensureIgnored(file), { status: 'not-ignored', added: '/designs.json' });
  assert.equal(read(path.join(repo, '.gitignore')), '/designs.json\n');
  assert.equal(checkIgnored(file), 'ignored');
});

test('a nested file gets its path from the repo root with a leading slash', () => {
  const repo = makeRepo();
  const dir = path.join(repo, '.plans', 'mockbacklog');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'designs.json');
  fs.writeFileSync(file, '{}');
  assert.equal(appendIgnoreLine(file), '/.plans/mockbacklog/designs.json');
  assert.equal(checkIgnored(file), 'ignored');
});

test('changes nothing when the line is already present', () => {
  const repo = makeRepo();
  const file = path.join(repo, 'designs.json');
  fs.writeFileSync(file, '{}');
  fs.writeFileSync(path.join(repo, '.gitignore'), 'node_modules\n/designs.json\n');
  assert.deepEqual(ensureIgnored(file), { status: 'ignored' });
  assert.equal(read(path.join(repo, '.gitignore')), 'node_modules\n/designs.json\n');
});

test('reports a tracked file and leaves .gitignore alone', () => {
  const repo = makeRepo();
  const file = path.join(repo, 'designs.json');
  fs.writeFileSync(file, '{}');
  git(repo, 'add', 'designs.json');
  git(repo, 'commit', '-q', '-m', 'add designs');
  assert.deepEqual(ensureIgnored(file), { status: 'tracked' });
  assert.equal(fs.existsSync(path.join(repo, '.gitignore')), false);
});

test('reports not-a-repo outside a git work tree', () => {
  const dir = tempRoot();
  const file = path.join(dir, 'designs.json');
  fs.writeFileSync(file, '{}');
  assert.equal(checkIgnored(file), 'not-a-repo');
  assert.deepEqual(ensureIgnored(file), { status: 'not-a-repo' });
  assert.equal(fs.existsSync(path.join(dir, '.gitignore')), false);
  assert.throws(() => appendIgnoreLine(file), /not inside a git work tree/);
});

test('keeps the CRLF line ending of an existing .gitignore', () => {
  const repo = makeRepo();
  const file = path.join(repo, 'designs.json');
  fs.writeFileSync(file, '{}');
  fs.writeFileSync(path.join(repo, '.gitignore'), 'node_modules\r\ndist\r\n');
  ensureIgnored(file);
  assert.equal(read(path.join(repo, '.gitignore')), 'node_modules\r\ndist\r\n/designs.json\r\n');
});

test('adds a newline first when .gitignore does not end with one', () => {
  const repo = makeRepo();
  const file = path.join(repo, 'designs.json');
  fs.writeFileSync(file, '{}');
  fs.writeFileSync(path.join(repo, '.gitignore'), 'node_modules');
  ensureIgnored(file);
  assert.equal(read(path.join(repo, '.gitignore')), 'node_modules\n/designs.json\n');
});

test('adds the newline in the file own ending when a CRLF .gitignore has no trailing newline', () => {
  const repo = makeRepo();
  const file = path.join(repo, 'designs.json');
  fs.writeFileSync(file, '{}');
  fs.writeFileSync(path.join(repo, '.gitignore'), 'a\r\nb');
  ensureIgnored(file);
  assert.equal(read(path.join(repo, '.gitignore')), 'a\r\nb\r\n/designs.json\r\n');
});

test("writes the line to the file's own folder when asked, and leaves the root .gitignore alone", () => {
  const repo = makeRepo();
  const dir = path.join(repo, 'reports');
  fs.mkdirSync(dir);
  const file = path.join(dir, '.doc-comments.json');
  fs.writeFileSync(path.join(repo, '.gitignore'), 'node_modules\n');
  fs.writeFileSync(path.join(dir, '.gitignore'), 'drafts');
  assert.deepEqual(ensureIgnored(file, { inFileFolder: true }), { status: 'not-ignored', added: '/.doc-comments.json' });
  assert.equal(read(path.join(dir, '.gitignore')), 'drafts\n/.doc-comments.json\n');
  assert.equal(read(path.join(repo, '.gitignore')), 'node_modules\n');
  assert.equal(checkIgnored(file), 'ignored');
});

test("refuses a .gitignore in the file's folder that is a link", () => {
  const repo = makeRepo();
  const outside = tempRoot();
  // A junction needs no special right on Windows, and lstat reports it as a link.
  fs.symlinkSync(outside, path.join(repo, '.gitignore'), 'junction');
  assert.throws(() => ensureIgnored(path.join(repo, '.doc-comments.json'), { inFileFolder: true }), /is a link/);
  assert.deepEqual(fs.readdirSync(outside), []);
});
