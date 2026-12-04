import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Scenarios of "protect-term-list" run against jois-protect.ps1 on a fake list under .scratch/. The real ~/.claude/pii-terms.txt,
// PATH and settings.json are never read: every run sets JOIS_PROTECT_TERMS, and doctor runs get their own PATH string, settings file,
// git hooks folder and bin folder through JOIS_PROTECT_* variables. Sample text is built from pieces so that this committed file
// holds no real-looking link or home path.
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SCRIPT = path.join(REPO, 'toolkit', 'protect', 'jois-protect.ps1');
const scratch = path.join(REPO, '.scratch');
fs.mkdirSync(scratch, { recursive: true });
const dir = fs.mkdtempSync(path.join(scratch, 'protect-cli-'));
test.after(() => fs.rmSync(dir, { recursive: true }));

const ARTIFACT = 'https://claude.ai/' + 'artifact/';
let counter = 0;
function freshList(content) {
  const file = path.join(dir, `terms-${counter++}.txt`);
  if (content !== undefined) fs.writeFileSync(file, content);
  return file;
}
function run(args, list, extraEnv = {}, cwd = dir) {
  const result = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', SCRIPT, ...args], {
    encoding: 'utf8',
    cwd,
    env: { ...process.env, JOIS_PROTECT_TERMS: list, ...extraEnv },
  });
  return { code: result.status, out: result.stdout, err: result.stderr };
}

test('list shows every term grouped by kind', () => {
  const list = freshList('brand\tAcme\nidentity\tZed Zed\n');
  const r = run(['list'], list);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /brand/);
  assert.match(r.out, /Acme/);
  assert.match(r.out, /Zed Zed/);
});

test('list --mask shows a count per kind and no term', () => {
  const list = freshList('brand\tAcme\nbrand\tGlobex\nlink\tinternal.example.net\n');
  const r = run(['list', '--mask'], list);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /brand: 2/);
  assert.match(r.out, /link: 1/);
  for (const term of ['Acme', 'Globex', 'internal']) assert.ok(!r.out.includes(term));
});

test('add writes the term under its kind and creates a missing list', () => {
  const list = freshList();
  const r = run(['add', 'Some Company', '--kind', 'brand'], list);
  assert.equal(r.code, 0, r.err);
  assert.equal(fs.readFileSync(list, 'utf8'), 'brand\tSome Company\n');
});

test('add without --kind uses brand and keeps earlier lines', () => {
  const list = freshList('# note\nlink\tinternal.example.net\n');
  assert.equal(run(['add', 'Acme'], list).code, 0);
  assert.equal(fs.readFileSync(list, 'utf8'), '# note\nlink\tinternal.example.net\nbrand\tAcme\n');
});

test('adding a duplicate leaves the list unchanged and says so', () => {
  const list = freshList('brand\tAcme\n');
  const r = run(['add', 'Acme', '--kind', 'identity'], list);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /already exists/);
  assert.equal(fs.readFileSync(list, 'utf8'), 'brand\tAcme\n');
});

test('add rejects an unknown kind and a bad regular expression with exit 2', () => {
  const list = freshList('brand\tAcme\n');
  const kind = run(['add', 'X', '--kind', 'nope'], list);
  assert.equal(kind.code, 2);
  assert.match(kind.err, /usage/);
  assert.equal(run(['add', 're:(unclosed'], list).code, 2);
  assert.equal(fs.readFileSync(list, 'utf8'), 'brand\tAcme\n');
});

test('remove deletes the entry and prints what it removed', () => {
  const list = freshList('brand\tAcme\nbrand\tGlobex\n');
  const r = run(['remove', 'Globex'], list);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Removed: brand\tGlobex/);
  assert.equal(fs.readFileSync(list, 'utf8'), 'brand\tAcme\n');
});

test('removing the last entry needs --yes', () => {
  const list = freshList('brand\tAcme\n');
  const refused = run(['remove', 'Acme'], list);
  assert.notEqual(refused.code, 0);
  assert.match(refused.err, /--yes/);
  assert.equal(fs.readFileSync(list, 'utf8'), 'brand\tAcme\n');
  assert.equal(run(['remove', 'Acme', '--yes'], list).code, 0);
  assert.equal(fs.readFileSync(list, 'utf8'), '');
});

test('removing a regular expression needs --yes', () => {
  const list = freshList('brand\tAcme\nidentity\tre:Zed[0-9]+\n');
  const refused = run(['remove', 're:Zed[0-9]+'], list);
  assert.notEqual(refused.code, 0);
  assert.match(refused.err, /--yes/);
  assert.equal(run(['remove', 're:Zed[0-9]+', '--yes'], list).code, 0);
  assert.equal(fs.readFileSync(list, 'utf8'), 'brand\tAcme\n');
});

test('removing an unknown term exits non-zero', () => {
  const list = freshList('brand\tAcme\nbrand\tGlobex\n');
  assert.equal(run(['remove', 'Nobody'], list).code, 1);
});

test('usage errors exit 2', () => {
  const list = freshList('brand\tAcme\n');
  assert.equal(run([], list).code, 2);
  assert.equal(run(['bogus'], list).code, 2);
  assert.equal(run(['add'], list).code, 2);
  assert.equal(run(['list', '--nope'], list).code, 2);
  assert.equal(run(['check'], list).code, 2);
});

test('add refuses to write a list that sits inside a git repository and is not ignored', () => {
  const repo = path.join(dir, 'inner-repo');
  fs.mkdirSync(repo);
  assert.equal(spawnSync('git', ['init', '-q'], { cwd: repo }).status, 0);
  const list = path.join(repo, 'terms.txt');
  const r = run(['add', 'Acme'], list, {}, repo);
  assert.equal(r.code, 3);
  assert.match(r.err, /git repository/);
  assert.ok(!fs.existsSync(list));
  const status = spawnSync('git', ['status', '--porcelain'], { cwd: repo, encoding: 'utf8' });
  assert.equal(status.stdout, '');
});

test('add writes a list that git ignores, so the repository shows no change', () => {
  const repo = path.join(dir, 'inner-repo-ignored');
  fs.mkdirSync(repo);
  assert.equal(spawnSync('git', ['init', '-q'], { cwd: repo }).status, 0);
  fs.writeFileSync(path.join(repo, '.gitignore'), 'terms.txt\n');
  const r = run(['add', 'Acme'], path.join(repo, 'terms.txt'), {}, repo);
  assert.equal(r.code, 0, r.err);
  const status = spawnSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: repo, encoding: 'utf8' });
  assert.equal(status.stdout.trim(), '?? .gitignore');
});

test('check names the file, line and kind, never the text, and exits non-zero', () => {
  const list = freshList('brand\tAcme\n');
  const folder = path.join(dir, 'scan-hit');
  fs.mkdirSync(folder);
  fs.writeFileSync(path.join(folder, 'clean.md'), 'nothing here\n');
  fs.writeFileSync(path.join(folder, 'dirty.md'), `ok\nAcme is here ${ARTIFACT}zz9Xy\n`);
  const r = run(['check', folder], list);
  assert.equal(r.code, 1);
  const lines = r.out.split(/\r?\n/).filter((l) => l.includes('dirty.md'));
  assert.equal(lines.length, 2);
  assert.ok(lines.every((l) => l.endsWith(':2 brand') || l.endsWith(':2 link')));
  assert.ok(!r.out.includes('clean.md'));
  for (const secret of ['Acme', 'zz9Xy']) assert.ok(!r.out.includes(secret) && !r.err.includes(secret));
});

test('check exits 0 on a clean file', () => {
  const list = freshList('brand\tAcme\n');
  const file = path.join(dir, 'clean.txt');
  fs.writeFileSync(file, 'nothing here\n');
  const r = run(['check', file], list);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /No matches/);
});

// doctor: every input comes from a fake folder under .scratch/.
function doctorSetup(name, { hooks = [], settings = null, listExists = true } = {}) {
  const base = path.join(dir, name);
  const hooksDir = path.join(base, 'githooks');
  fs.mkdirSync(hooksDir, { recursive: true });
  for (const h of hooks) fs.writeFileSync(path.join(hooksDir, h), '#!/bin/sh\n');
  const settingsFile = path.join(base, 'settings.json');
  if (settings) fs.writeFileSync(settingsFile, JSON.stringify(settings));
  const bin = path.join(base, 'main', 'bin');
  const list = path.join(base, 'terms.txt');
  if (listExists) fs.writeFileSync(list, 'brand\tAcme\n');
  return { base, bin, list, env: { JOIS_PROTECT_BIN: bin, JOIS_PROTECT_SETTINGS: settingsFile, JOIS_PROTECT_GITHOOKS: hooksDir } };
}
const wiredSettings = { hooks: { PreToolUse: [{ matcher: 'Write', hooks: [{ type: 'command', command: 'powershell -File hook-write.ps1' }] }] } };
const fixLines = (out) => out.split(/\r?\n/).filter((l) => l.startsWith('fix: '));

test('doctor reports a healthy setup with no problem and exit 0', () => {
  const s = doctorSetup('doc-ok', { hooks: ['pre-commit', 'commit-msg'], settings: wiredSettings });
  const r = run(['doctor'], s.list, { ...s.env, JOIS_PROTECT_PATH: `C:\\Windows;${s.bin}` });
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /No problems/);
  assert.equal(fixLines(r.out).length, 0);
});

test('doctor flags a PATH entry under a .trees worktree and names the main checkout bin', () => {
  const s = doctorSetup('doc-tree', { hooks: ['pre-commit', 'commit-msg'], settings: wiredSettings });
  const worktreeBin = path.join(s.base, 'repo', '.trees', 'feature', 'bin');
  const r = run(['doctor'], s.list, { ...s.env, JOIS_PROTECT_PATH: `C:\\Windows;${worktreeBin}` });
  assert.equal(r.code, 1);
  assert.match(r.out, /may be deleted/);
  const mainBin = path.join(s.base, 'repo', 'bin');
  assert.ok(r.out.includes(mainBin), r.out);
  assert.equal(fixLines(r.out).length, 1);
  assert.ok(fixLines(r.out)[0].includes(mainBin));
});

test('doctor flags a bin folder that is not on PATH', () => {
  const s = doctorSetup('doc-nopath', { hooks: ['pre-commit', 'commit-msg'], settings: wiredSettings });
  const r = run(['doctor'], s.list, { ...s.env, JOIS_PROTECT_PATH: 'C:\\Windows' });
  assert.equal(r.code, 1);
  assert.match(r.out, /not on PATH/);
  assert.ok(fixLines(r.out)[0].includes(s.bin));
});

test('doctor flags a missing list, an unwired Claude hook and missing git hooks', () => {
  const s = doctorSetup('doc-three', { listExists: false });
  const r = run(['doctor'], s.list, { ...s.env, JOIS_PROTECT_PATH: s.bin });
  assert.equal(r.code, 1);
  assert.match(r.out, /term list does not exist/);
  assert.match(r.out, /hook-write/);
  assert.match(r.out, /pre-commit, commit-msg/);
  assert.equal(fixLines(r.out).length, 3);
});

test('doctor with three problems runs no fix and changes nothing', () => {
  const s = doctorSetup('doc-nochange', { listExists: false });
  const before = fs.readdirSync(s.base, { recursive: true }).sort();
  const r = run(['doctor'], s.list, { ...s.env, JOIS_PROTECT_PATH: s.bin });
  assert.equal(fixLines(r.out).length, 3);
  assert.deepEqual(fs.readdirSync(s.base, { recursive: true }).sort(), before);
  assert.ok(!fs.existsSync(s.list));
  assert.ok(!fs.existsSync(path.join(s.base, 'settings.json')));
  assert.deepEqual(fs.readdirSync(path.join(s.base, 'githooks')), []);
});

test('doctor treats a settings file without a hook-write command as unwired', () => {
  const other = { hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'echo hi' }] }] } };
  const s = doctorSetup('doc-other', { hooks: ['pre-commit', 'commit-msg'], settings: other });
  const r = run(['doctor'], s.list, { ...s.env, JOIS_PROTECT_PATH: s.bin });
  assert.equal(r.code, 1);
  assert.equal(fixLines(r.out).length, 1);
  assert.match(r.out, /hook-write/);
});
