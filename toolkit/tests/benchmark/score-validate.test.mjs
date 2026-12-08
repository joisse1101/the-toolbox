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

test('the case expects a mix of met and not met verdicts, and two browser claims', () => {
  const verdicts = new Set(caseDef.expected.map((e) => e.verdict));
  assert.deepEqual([...verdicts].sort(), ['met', 'not met']);
  assert.equal(caseDef.expected.filter((e) => e.browser).length, 2);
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
  assert.equal(r.right, 6);
  assert.equal(r.quality, 6 / 7);
});

test('an extra claim lowers the score by the weight of one wrong claim', () => {
  const r = score('extra');
  assert.deepEqual(r.extra, ['T-streaks-mock-extra']);
  assert.equal(r.right, 7);
  assert.equal(r.quality, 6 / 7);
});

test('a wrong verdict and the floor at 0', () => {
  const claims = parseValidation(fixture('validations', 'exact.md')).map((c) => ({ ...c, verdict: c.verdict === 'met' ? 'not met' : 'met' }));
  assert.equal(scoreValidate(claims, caseDef.expected).quality, 0);
  const extras = Array.from({ length: 12 }, (_, i) => ({ claim: `E${i}`, source: `mock-extra-${i}`, verdict: 'met' }));
  assert.equal(scoreValidate(extras, caseDef.expected).quality, 0);
});

test('backend-only scoring leaves out the claims that need a browser and does not count them as extra', () => {
  const r = score('missing', { backendOnly: true });
  assert.equal(r.expected, 5);
  assert.equal(r.quality, 1);
  const claims = parseValidation(fixture('validations', 'exact.md'));
  const withoutBrowser = claims.filter((c) => !/^H1-HT/.test(c.source));
  assert.equal(scoreValidate(withoutBrowser, caseDef.expected, { backendOnly: true }).quality, 1);
  assert.equal(scoreValidate(claims, caseDef.expected, { backendOnly: true }).extra.length, 0);
  assert.equal(scoreValidate(withoutBrowser, caseDef.expected).quality, 5 / 7);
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
