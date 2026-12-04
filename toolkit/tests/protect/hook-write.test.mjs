import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Scenarios of "sensitive-info-guard" for the Claude PreToolUse hook (hook-write.ps1). Each run feeds made-up call JSON on standard
// input, uses a fake term list under .scratch/ (JOIS_PROTECT_TERMS) and a temporary git repo under .scratch/ whose own .git is the
// one git finds (git runs with -C on the nested repo). Sample text is built from pieces so this file holds no real-looking link.
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const HOOK = path.join(REPO, 'toolkit', 'protect', 'hook-write.ps1');
const scratch = path.join(REPO, '.scratch');
fs.mkdirSync(scratch, { recursive: true });
const dir = fs.mkdtempSync(path.join(scratch, 'protect-hook-'));
test.after(() => fs.rmSync(dir, { recursive: true }));

const work = path.join(dir, 'work');
fs.mkdirSync(work);
const git = (...args) => spawnSync('git', ['-C', work, ...args], { encoding: 'utf8' });
assert.equal(git('init', '-q').status, 0);
fs.writeFileSync(path.join(work, '.gitignore'), 'private/\n');
const list = path.join(dir, 'terms.txt');
fs.writeFileSync(list, 'brand\tAcme\n');

const ARTIFACT = 'https://claude.ai/' + 'artifact/abc123';
const target = path.join(work, 'notes.md');

function runHook(call) {
  const r = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', HOOK], {
    encoding: 'utf8',
    cwd: work,
    input: JSON.stringify({ cwd: work, ...call }),
    env: { ...process.env, JOIS_PROTECT_TERMS: list },
  });
  return { code: r.status, out: r.stdout, err: r.stderr };
}
const write = (content, file = target) => ({ tool_name: 'Write', tool_input: { file_path: file, content } });

test('a write that holds a match is blocked with file, line and kind, and the file is not written', () => {
  const r = runHook(write(`first\nsee ${ARTIFACT}\n`));
  assert.equal(r.code, 2);
  assert.ok(r.err.includes(`${target}:2 link`), r.err);
  assert.match(r.err, /placeholder/);
  assert.match(r.err, /git-ignored/);
  assert.ok(!fs.existsSync(target));
});

test('the message never holds the matched text', () => {
  const r = runHook(write(`${ARTIFACT} and Acme`));
  assert.equal(r.code, 2);
  assert.ok(!r.err.includes('abc123'));
  assert.ok(!r.err.includes('Acme'));
  assert.ok(!r.out.includes('abc123'));
});

test('a clean write adds no output and exits 0', () => {
  const r = runHook(write('# Notes\n\nNothing sensitive here.\n'));
  assert.equal(r.code, 0, r.err);
  assert.equal(r.out, '');
  assert.equal(r.err, '');
});

test('a write to a git-ignored file is allowed even with a match, also in a folder that does not exist yet', () => {
  const existing = runHook(write(`${ARTIFACT}`, path.join(work, 'private', 'values.md')));
  assert.equal(existing.code, 0, existing.err);
  const deeper = runHook(write(`${ARTIFACT}`, path.join(work, 'private', 'a', 'b', 'values.md')));
  assert.equal(deeper.code, 0, deeper.err);
  assert.equal(deeper.out, '');
});

test('an Edit is checked on new_string', () => {
  const bad = runHook({ tool_name: 'Edit', tool_input: { file_path: target, old_string: 'x', new_string: `a\nb Acme` } });
  assert.equal(bad.code, 2);
  assert.ok(bad.err.includes(`${target}:2 brand`), bad.err);
  const ok = runHook({ tool_name: 'Edit', tool_input: { file_path: target, old_string: 'Acme', new_string: 'Example Co' } });
  assert.equal(ok.code, 0, ok.err);
});

test('a MultiEdit is checked on every edits[].new_string', () => {
  const edits = [{ old_string: 'a', new_string: 'fine' }, { old_string: 'b', new_string: `x ${ARTIFACT}` }];
  const bad = runHook({ tool_name: 'MultiEdit', tool_input: { file_path: target, edits } });
  assert.equal(bad.code, 2);
  assert.ok(bad.err.includes(`${target}:1 link`), bad.err);
  const ok = runHook({ tool_name: 'MultiEdit', tool_input: { file_path: target, edits: [edits[0]] } });
  assert.equal(ok.code, 0, ok.err);
});

test('a relative file path is resolved against cwd', () => {
  const r = runHook({ tool_name: 'Write', tool_input: { file_path: path.join('private', 'x.md'), content: ARTIFACT } });
  assert.equal(r.code, 0, r.err);
  const blocked = runHook({ tool_name: 'Write', tool_input: { file_path: 'plain.md', content: ARTIFACT } });
  assert.equal(blocked.code, 2);
});
