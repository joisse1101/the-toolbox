import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { defectApplies, parseValidation, scoreValidate } from '../../benchmark/lib/score-validate.mjs';
import { loadCases } from '../../benchmark/lib/args.mjs';
import { CASES_DIR, SAMPLE_DIR } from '../../benchmark/lib/paths.mjs';
import { fixture, scratchDir } from './helpers.mjs';

const caseDef = loadCases(['validate'])[0];
const score = (name, options) => scoreValidate(parseValidation(fixture('validations', `${name}.md`)), caseDef.expected, options);

test('the case expects all three verdicts, and five browser claims', () => {
  const verdicts = new Set(caseDef.expected.map((e) => e.verdict));
  assert.deepEqual([...verdicts].sort(), ['could not test', 'met', 'not met']);
  assert.equal(caseDef.expected.filter((e) => e.browser).length, 5);
});

test('claims numbered in another order still match by Source', () => {
  const claims = parseValidation(fixture('validations', 'reordered.md'));
  assert.equal(claims[0].claim, 'X9');
  const r = score('reordered');
  assert.equal(r.quality, 1);
  assert.deepEqual([r.wrong, r.missing, r.extra], [[], [], []]);
  assert.equal(score('exact').quality, 1);
});

test('a missing claim counts as wrong', () => {
  const r = score('missing');
  assert.deepEqual(r.missing, ['H1-HT-0002 AC1']);
  assert.equal(r.right, 7);
  assert.equal(r.quality, 7 / 8);
});

test('an extra claim lowers the score by the weight of one wrong claim', () => {
  const r = score('extra');
  assert.deepEqual(r.extra, ['T-streaks-mock-extra']);
  assert.equal(r.right, 8);
  assert.equal(r.quality, 7 / 8);
});

test('a wrong verdict and the floor at 0', () => {
  const claims = parseValidation(fixture('validations', 'exact.md')).map((c) => ({ ...c, verdict: c.verdict === 'met' ? 'not met' : 'met' }));
  assert.equal(scoreValidate(claims, caseDef.expected).quality, 0);
  const extras = Array.from({ length: 12 }, (_, i) => ({ claim: `E${i}`, source: `mock-extra-${i}`, verdict: 'met' }));
  assert.equal(scoreValidate(extras, caseDef.expected).quality, 0);
});

test('backend-only scoring leaves out the claims that need a browser and does not count them as extra', () => {
  const r = score('missing', { backendOnly: true });
  assert.equal(r.expected, 3);
  assert.equal(r.quality, 1);
  const claims = parseValidation(fixture('validations', 'exact.md'));
  const browser = caseDef.expected.filter((e) => e.browser).map((e) => e.source);
  const withoutBrowser = claims.filter((c) => !browser.includes(c.source));
  assert.equal(scoreValidate(withoutBrowser, caseDef.expected, { backendOnly: true }).quality, 1);
  assert.equal(scoreValidate(claims, caseDef.expected, { backendOnly: true }).extra.length, 0);
  assert.equal(scoreValidate(withoutBrowser, caseDef.expected).quality, 3 / 8);
});

test('the seeded defect patch applies cleanly to the validated stage', () => {
  const dir = scratchDir('score-validate-');
  try {
    // The validated stage's code is the baseline app plus the reference build patch (the later stages add only .plans files).
    for (const name of ['app', 'wiki']) fs.cpSync(path.join(SAMPLE_DIR, name), path.join(dir, name), { recursive: true, filter: (s) => !/node_modules|[\\/]dist([\\/]|$)/.test(s) });
    const git = (...args) => { const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8' }); assert.equal(r.status, 0, `git ${args[0]}: ${r.stderr}`); };
    for (const args of [['init', '-q', '-b', 'sample'], ['config', 'user.name', 'testuser'], ['config', 'user.email', 'testuser@example.com'], ['config', 'core.autocrlf', 'false']]) git(...args);
    for (const e of fs.readdirSync(path.join(dir, 'app', 'src'))) {
      const f = path.join(dir, 'app', 'src', e);
      fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'));
    }
    for (const args of [['add', '-A'], ['commit', '-q', '-m', 'baseline'], ['am', '--quiet', path.join(SAMPLE_DIR, 'stages', 'built', 'built.patch')]]) git(...args);
    const patch = path.join(CASES_DIR, 'validate-defect.patch');
    assert.equal(defectApplies(dir, patch).ok, true, defectApplies(dir, patch).stderr);
    // The patch changes one behaviour only: the gap day in the best streak.
    assert.deepEqual(fs.readFileSync(patch, 'utf8').split('\n').filter((l) => /^diff /.test(l)), ['diff --git a/app/src/streak.ts b/app/src/streak.ts']);
    // Applied twice it no longer applies, so a patch that was already in place is noticed.
    git('apply', '--whitespace=nowarn', patch);
    assert.equal(defectApplies(dir, patch).ok, false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Sources with the criterion in parentheses match their expected Source, and the notes after the table are not claims', () => {
  const claims = parseValidation(fixture('validations', 'annotated.md'));
  assert.equal(claims.length, 8);
  assert.equal(claims[0].source, 'T-streaks-count-current (AC-streaks-current)');
  const r = score('annotated');
  assert.equal(r.quality, 1);
  assert.deepEqual([r.wrong, r.missing, r.extra], [[], [], []]);
});

test('a Source matches only as a whole term: AC1 is not AC12 and best is not best-cache', () => {
  const claim = (source, verdict = 'met') => ({ claim: 'C', source, verdict });
  const only = (expected) => expected.map((source) => ({ source, verdict: 'met' }));
  const a = scoreValidate([claim('H1-HT-0001 AC12')], only(['H1-HT-0001 AC1']));
  assert.deepEqual([a.right, a.missing, a.extra], [0, ['H1-HT-0001 AC1'], ['H1-HT-0001 AC12']]);
  const b = scoreValidate([claim('T-streaks-best-cache')], only(['T-streaks-best']));
  assert.deepEqual([b.right, b.extra], [0, ['T-streaks-best-cache']]);
  const c = scoreValidate([claim('T-streaks-best-cache'), claim('T-streaks-best (AC-x)')], only(['T-streaks-best', 'T-streaks-best-cache']));
  assert.deepEqual([c.right, c.missing, c.extra], [2, [], []]);
  for (const cell of ['T-streaks-best (AC1)', 'T-streaks-best, AC1', 'T-streaks-best; T-other', '`T-streaks-best`: AC1']) {
    assert.equal(scoreValidate([claim(cell)], only(['T-streaks-best'])).right, 1, cell);
  }
});

test('a cell that holds two expected Sources counts for the first one that appears', () => {
  const expected = [{ source: 'T-a', verdict: 'met' }, { source: 'T-b', verdict: 'met' }];
  const r = scoreValidate([{ claim: 'C1', source: 'T-b, T-a', verdict: 'met' }], expected);
  assert.deepEqual([r.right, r.missing, r.extra], [1, ['T-a'], []]);
});
