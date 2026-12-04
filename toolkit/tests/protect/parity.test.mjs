import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// The same texts go to the Claude hook, the pre-commit hook and `jois-protect check`; their verdicts (match or not, and the kinds)
// must agree. Everything runs on a fake term list and a temporary repo under .scratch/ (git runs with -C on that nested repo).
// Sample text is built from pieces so this file holds no real-looking link, name or home path.
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const PROTECT = path.join(REPO, 'toolkit', 'protect');
const scratch = path.join(REPO, '.scratch');
fs.mkdirSync(scratch, { recursive: true });
const dir = fs.mkdtempSync(path.join(scratch, 'protect-parity-'));
test.after(() => fs.rmSync(dir, { recursive: true }));

const list = path.join(dir, 'terms.txt');
fs.writeFileSync(list, 'brand\tAcme\n');
const env = { ...process.env, JOIS_PROTECT_TERMS: list, JOIS_PROTECT_HOME: PROTECT };

const work = path.join(dir, 'work');
fs.mkdirSync(work);
const git = (...args) => spawnSync('git', ['-C', work, ...args], { encoding: 'utf8', env });
assert.equal(git('init', '-q').status, 0);
git('config', 'user.name', 'Test');
git('config', 'user.email', 'test@example.com');
git('config', 'commit.gpgsign', 'false');
for (const name of ['pre-commit', 'commit-msg']) {
  fs.copyFileSync(path.join(PROTECT, 'hooks', name), path.join(work, '.git', 'hooks', name));
}

const ps = (args, options = {}) =>
  spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ...args], { encoding: 'utf8', env, ...options });

const TEXTS = [
  { name: 'clean', text: 'Nothing sensitive here.', kinds: [] },
  { name: 'link', text: 'see https://claude.ai/' + 'artifact/abc123', kinds: ['link'] },
  { name: 'home path', text: 'saved to C:\\' + 'Users\\' + 'Zorblax\\notes', kinds: ['path'] },
  { name: 'list term', text: 'a note about Acme today', kinds: ['brand'] },
  { name: 'term inside a longer word', text: 'the Acmetron device', kinds: [] },
  { name: 'placeholder link', text: 'see https://claude.ai/' + 'artifact/mock-1', kinds: [] },
];

function kindsOf(output) {
  const found = [...output.matchAll(/:\d+ (\w+)\s*$/gm)].map((m) => m[1]);
  return [...new Set(found)].sort();
}

function viaHook(text) {
  const target = path.join(work, 'hook-target.md');
  const r = ps([path.join(PROTECT, 'hook-write.ps1')], {
    cwd: work,
    input: JSON.stringify({ cwd: work, tool_name: 'Write', tool_input: { file_path: target, content: text } }),
  });
  return { blocked: r.status === 2, kinds: kindsOf(r.stderr) };
}

let commitNumber = 0;
function viaPreCommit(text) {
  fs.writeFileSync(path.join(work, 'staged.md'), `${text}\n`);
  git('add', 'staged.md');
  const r = git('commit', '-m', `change ${commitNumber++}`);
  return { blocked: r.status !== 0, kinds: kindsOf(r.stdout + r.stderr) };
}

function viaCheck(text) {
  const file = path.join(dir, 'checked.md');
  fs.writeFileSync(file, `${text}\n`);
  const r = ps([path.join(PROTECT, 'jois-protect.ps1'), 'check', file]);
  assert.ok(r.status === 0 || r.status === 1, r.stderr);
  return { blocked: r.status === 1, kinds: kindsOf(r.stdout) };
}

for (const { name, text, kinds } of TEXTS) {
  test(`the hook, the pre-commit hook and check agree on: ${name}`, () => {
    const expected = { blocked: kinds.length > 0, kinds };
    assert.deepEqual(viaHook(text), expected, 'Claude hook');
    assert.deepEqual(viaPreCommit(text), expected, 'pre-commit hook');
    assert.deepEqual(viaCheck(text), expected, 'check');
  });
}
