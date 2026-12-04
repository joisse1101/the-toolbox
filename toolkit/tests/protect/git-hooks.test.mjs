import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Scenarios of "sensitive-info-guard" for the git hooks. Each test makes a temporary repo under .scratch/ (its own .git, so git runs
// with -C on that repo and never touches the outer one), copies the pre-commit and commit-msg files into its .git/hooks, and points
// the hooks at the toolkit through JOIS_PROTECT_HOME. A fake term list under .scratch/ is used (JOIS_PROTECT_TERMS). Sample text is
// built from pieces so this file holds no real-looking link.
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const PROTECT = path.join(REPO, 'toolkit', 'protect');
const HOOKS = path.join(PROTECT, 'hooks');
const scratch = path.join(REPO, '.scratch');
fs.mkdirSync(scratch, { recursive: true });
const dir = fs.mkdtempSync(path.join(scratch, 'protect-githooks-'));
test.after(() => fs.rmSync(dir, { recursive: true }));

const list = path.join(dir, 'terms.txt');
fs.writeFileSync(list, 'brand\tAcme\n');
const ARTIFACT = 'https://claude.ai/' + 'artifact/abc123';

let counter = 0;
function makeRepo() {
  const work = path.join(dir, `repo-${counter++}`);
  fs.mkdirSync(work);
  const git = (...args) =>
    spawnSync('git', ['-C', work, ...args], {
      encoding: 'utf8',
      env: { ...process.env, JOIS_PROTECT_TERMS: list, JOIS_PROTECT_HOME: PROTECT },
    });
  assert.equal(git('init', '-q').status, 0);
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.com');
  git('config', 'commit.gpgsign', 'false');
  const install = () => {
    for (const name of ['pre-commit', 'commit-msg']) fs.copyFileSync(path.join(HOOKS, name), path.join(work, '.git', 'hooks', name));
  };
  const write = (file, text) => fs.writeFileSync(path.join(work, file), text);
  return { work, git, install, write };
}

test('a staged file with a match fails the commit with file, line and kind, and no matched text', () => {
  const r = makeRepo();
  r.install();
  r.write('notes.md', `one\ntwo\nsee ${ARTIFACT}\n`);
  r.git('add', 'notes.md');
  const c = r.git('commit', '-m', 'add notes');
  assert.notEqual(c.status, 0);
  const output = c.stdout + c.stderr;
  assert.ok(output.includes('notes.md:3 link'), output);
  assert.ok(!output.includes('abc123'));
  assert.notEqual(r.git('rev-parse', '--verify', 'HEAD').status, 0, 'no commit was made');
});

test('a match only in a removed line does not block the commit', () => {
  const r = makeRepo();
  r.write('notes.md', `keep\nAcme was here\n`);
  r.git('add', 'notes.md');
  assert.equal(r.git('commit', '-m', 'first').status, 0);
  r.install();
  r.write('notes.md', `keep\nExample Co was here\n`);
  r.git('add', 'notes.md');
  const c = r.git('commit', '-m', 'clean up');
  assert.equal(c.status, 0, c.stdout + c.stderr);
});

test('a match in an added line is reported with its line number in the new file', () => {
  const r = makeRepo();
  r.write('notes.md', 'a\nb\nc\n');
  r.git('add', 'notes.md');
  assert.equal(r.git('commit', '-m', 'first').status, 0);
  r.install();
  r.write('notes.md', 'a\nb\nc\nd\nAcme again\n');
  r.git('add', 'notes.md');
  const c = r.git('commit', '-m', 'more');
  assert.notEqual(c.status, 0);
  assert.ok((c.stdout + c.stderr).includes('notes.md:5 brand'), c.stdout + c.stderr);
});

test('a commit message with a match fails the commit with file, line and kind only', () => {
  const r = makeRepo();
  r.install();
  r.write('notes.md', 'clean\n');
  r.git('add', 'notes.md');
  const c = r.git('commit', '-m', 'subject\n\nwork for Acme');
  assert.notEqual(c.status, 0);
  const output = c.stdout + c.stderr;
  assert.match(output, /COMMIT_EDITMSG:3 brand/);
  assert.ok(!output.includes('Acme'));
  assert.notEqual(r.git('rev-parse', '--verify', 'HEAD').status, 0, 'no commit was made');
});

test('a clean commit passes both hooks', () => {
  const r = makeRepo();
  r.install();
  r.write('notes.md', 'clean\n');
  r.git('add', 'notes.md');
  const c = r.git('commit', '-m', 'add notes');
  assert.equal(c.status, 0, c.stdout + c.stderr);
  assert.equal(r.git('rev-parse', '--verify', 'HEAD').status, 0);
});

test('the hook files hold no absolute machine path', () => {
  for (const name of ['pre-commit', 'commit-msg']) {
    const text = fs.readFileSync(path.join(HOOKS, name), 'utf8');
    assert.ok(!/[A-Za-z]:[\\/]/.test(text), name);
    assert.ok(!text.includes('\r'), `${name} must use LF endings`);
  }
});
