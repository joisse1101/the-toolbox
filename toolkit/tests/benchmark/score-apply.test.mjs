import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { heldOutTestText, parseCounts, scoreApply, ticked, HELD_OUT_NAME } from '../../benchmark/lib/score-apply.mjs';
import { checkCase, loadCases } from '../../benchmark/lib/args.mjs';
import { FIXTURES, scratchDir, stubExec } from './helpers.mjs';

const caseDef = loadCases(['apply'])[0];
const heldOut = heldOutTestText({ file: caseDef.heldOut.file });
// What vitest reports for the held-out file; the stubbed npm prints it as its summary line.
const total = 11;

// Copies a fixture repo to a scratch folder so the scorer can write the held-out file into it.
function copyRepo(name) {
  const dir = scratchDir('score-apply-');
  fs.cpSync(path.join(FIXTURES, 'repos', name), dir, { recursive: true });
  return dir;
}

// Stands in for npm: the build and the tests pass only when the repo holds the model's streak.ts, as real code would be needed to load.
const npmStub = (dir) => stubExec(({ args, cwd }) => {
  assert.equal(cwd, path.join(dir, 'app'));
  const hasCode = fs.existsSync(path.join(dir, 'app', 'src', 'streak.ts'));
  if (args[0] === 'run') return { status: hasCode ? 0 : 2, stdout: '', stderr: '' };
  return hasCode
    ? { status: 0, stdout: `Tests  ${total} passed (${total})`, stderr: '' }
    : { status: 1, stdout: '', stderr: 'Error: Failed to resolve import "./streak"' };
});

test('the held-out text is the committed curated file and holds only tests of names the slice states', () => {
  assert.equal(caseDef.heldOut.file, 'cases/apply-heldout.test.ts');
  assert.match(caseDef.heldOut.why, /Interface contracts table and its tasks state/);
  // The slice states one function, so the file imports nothing else of the app, and the reference build's own helpers stay out of it.
  assert.deepEqual([...heldOut.matchAll(/^import .* from '(\..*)';$/gm)].map((m) => m[0]), ["import { streaks } from './streak';"]);
  assert.match(heldOut, /describe\('current streak'/);
  assert.match(heldOut, /describe\('best streak'/);
  const code = heldOut.replace(/^\/\/.*$/gm, '');
  assert.doesNotMatch(code, /countCurrent|countBest|previousDay|streakLine/);
});

test('the case check rejects a held-out file that is missing or not named', () => {
  const base = { stage: 'planned', prompt: 'p', tools: ['Bash'], scorer: 'apply' };
  assert.equal(checkCase('x', { ...base, heldOut: { file: caseDef.heldOut.file } }).heldOut.file, caseDef.heldOut.file);
  assert.throws(() => checkCase('x', { ...base, heldOut: { file: 'cases/no-such-file.test.ts' } }), /x\.json: "heldOut\.file" names cases\/no-such-file\.test\.ts, which does not exist/);
  assert.throws(() => checkCase('x', { ...base, heldOut: {} }), /x\.json: "heldOut\.file" must name/);
  assert.ok(checkCase('x', base));
});

test('the scorer copies the held-out file into the app under its own name and leaves the tests of the model alone', async () => {
  const dir = copyRepo('apply-done');
  try {
    const own = path.join(dir, 'app', 'src', 'streak.test.ts');
    fs.mkdirSync(path.dirname(own), { recursive: true });
    fs.writeFileSync(own, 'model test\n');
    await scoreApply({ runDir: dir, exec: npmStub(dir), caseDef });
    assert.equal(fs.readFileSync(path.join(dir, 'app', 'src', HELD_OUT_NAME), 'utf8'), heldOut);
    assert.equal(HELD_OUT_NAME, 'streak.heldout.test.ts');
    assert.equal(fs.readFileSync(own, 'utf8'), 'model test\n');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('counts and ticks are read from output and tasks.md', () => {
  assert.deepEqual(parseCounts('\u001b[32mTests\u001b[39m  2 failed | 38 passed (40)'), { passed: 38, failed: 2, total: 40 });
  assert.deepEqual(parseCounts('Tests  17 passed | 22 failed (39)'), { passed: 17, failed: 22, total: 39 });
  assert.deepEqual(parseCounts('Tests  7 passed (7)'), { passed: 7, failed: 0, total: 7 });
  assert.equal(parseCounts('FAIL src/x.test.ts'), null);
  assert.deepEqual(ticked('- [x] a\n  detail\n- [ ] b\n- [X] c\n'), { total: 3, done: 2 });
});

test('a finished fixture scores 1 on every part', async () => {
  const dir = copyRepo('apply-done');
  try {
    const exec = npmStub(dir);
    const r = await scoreApply({ runDir: dir, exec, caseDef, heldOutText: heldOut });
    assert.deepEqual(r.parts, { build: 1, tasks: 1, heldOut: 1 });
    assert.equal(r.quality, 1);
    // The held-out file is copied in under a new name, so no model test file is replaced.
    assert.ok(fs.existsSync(path.join(dir, 'app', 'src', HELD_OUT_NAME)));
    assert.deepEqual(exec.calls.map((c) => [c.command, c.args[0]]), [['npm', 'run'], ['npm', 'test']]);
    assert.equal(exec.calls[1].args[2], `src/${HELD_OUT_NAME}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a no-op fixture scores 0 on the held-out part', async () => {
  const dir = copyRepo('apply-noop');
  try {
    const r = await scoreApply({ runDir: dir, exec: npmStub(dir), caseDef, heldOutText: heldOut });
    assert.equal(r.parts.heldOut, 0);
    assert.equal(r.parts.build, 0);
    assert.equal(r.parts.tasks, 0);
    assert.equal(r.quality, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a build that passes and ticked tasks with failing held-out tests score the mean of the parts', async () => {
  const dir = copyRepo('apply-done');
  try {
    const exec = stubExec(({ args }) => (args[0] === 'run' ? { status: 0, stdout: '' } : { status: 1, stdout: `Tests  ${total - 10} failed | 10 passed (${total})` }));
    const r = await scoreApply({ runDir: dir, exec, caseDef, heldOutText: heldOut });
    assert.equal(r.parts.build, 1);
    assert.equal(r.parts.tasks, 1);
    assert.equal(r.parts.heldOut, 10 / total);
    assert.ok(Math.abs(r.quality - (2 + 10 / total) / 3) < 1e-9);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the held-out part is passed over the total in the vitest summary, not a count of test calls in the file', async () => {
  const dir = copyRepo('apply-done');
  try {
    const exec = stubExec(({ args }) => (args[0] === 'run' ? { status: 0, stdout: '' } : { status: 1, stdout: 'Tests  17 passed | 22 failed (39)' }));
    const r = await scoreApply({ runDir: dir, exec, caseDef, heldOutText: 'it("a", () => {});\n' });
    assert.equal(r.parts.heldOut, 17 / 39);
    assert.equal(r.detail.heldOutPassed, '17/39');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a held-out file with no summary or a total of 0 scores 0', async () => {
  for (const stdout of ['FAIL src/streak.heldout.test.ts\nError: Failed to resolve import', 'Tests  0 passed (0)']) {
    const dir = copyRepo('apply-done');
    try {
      const exec = stubExec(({ args }) => (args[0] === 'run' ? { status: 0, stdout: '' } : { status: 1, stdout }));
      const r = await scoreApply({ runDir: dir, exec, caseDef, heldOutText: heldOut });
      assert.equal(r.parts.heldOut, 0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});
