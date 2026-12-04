import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// "Command runs from any folder" (protect-term-list): the launcher runs from an unrelated folder on a fake list under .scratch/.
// The real ~/.claude/pii-terms.txt is never read, because JOIS_PROTECT_TERMS points at the fake list.
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const LAUNCHER = path.join(REPO, 'bin', 'jois-protect.cmd');
const scratch = path.join(REPO, '.scratch');
fs.mkdirSync(scratch, { recursive: true });
const dir = fs.mkdtempSync(path.join(scratch, 'protect-launcher-'));
test.after(() => fs.rmSync(dir, { recursive: true }));

const list = path.join(dir, 'terms.txt');
fs.writeFileSync(list, 'brand\tAcme\n');
const elsewhere = path.join(dir, 'unrelated folder');
fs.mkdirSync(elsewhere);

function launch(args) {
  const result = spawnSync('cmd.exe', ['/d', '/c', LAUNCHER, ...args], {
    encoding: 'utf8',
    cwd: elsewhere,
    env: { ...process.env, JOIS_PROTECT_TERMS: list },
  });
  return { code: result.status, out: result.stdout, err: result.stderr };
}

test('the launcher runs list from an unrelated folder', () => {
  const r = launch(['list']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Acme/);
});

test('the launcher passes every argument through', () => {
  const r = launch(['list', '--mask']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /brand: 1/);
  assert.ok(!r.out.includes('Acme'));
});

test('the launcher propagates a non-zero exit code', () => {
  assert.equal(launch(['bogus']).code, 2);
  assert.equal(launch(['remove', 'Acme']).code, 3);
});

test('the launcher holds no absolute path and runs without a profile or a policy check', () => {
  const text = fs.readFileSync(LAUNCHER, 'utf8');
  assert.ok(!/[A-Za-z]:[\\/]/.test(text), 'no drive path');
  assert.ok(!/(^|\s)\\\\/.test(text), 'no UNC path');
  assert.ok(!/\/(Users|home)\//i.test(text));
  assert.match(text, /%~dp0/);
  assert.match(text, /-NoProfile -ExecutionPolicy Bypass/);
});
