// The apply scorer. Quality is the mean of three parts, each 0 to 1: the app's build passes, the tasks of the slice are ticked,
// and the held-out tests pass against the model's code. The checks run through `exec` (npm) and read files; the model's own claim is never read.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { REPO_ROOT, SAMPLE_DIR } from './paths.mjs';

const lf = (t) => t.replace(/\r\n/g, '\n');
const stripAnsi = (t) => t.replace(/\u001b\[[0-9;]*m/g, '');

function scratchBase() {
  const base = path.join(REPO_ROOT, '.scratch');
  fs.mkdirSync(base, { recursive: true });
  return base;
}

// The held-out test file: apply the sample's reference build patch to a scratch copy of the baseline app and read the test file it adds.
// Returns the text with LF endings. A git repo in the scratch copy takes the patch with `git am`, as the sample's own test does.
export function heldOutTestText({ sampleDir = SAMPLE_DIR, patch, testFile, scratch = scratchBase() }) {
  const dir = fs.mkdtempSync(path.join(scratch, 'heldout-'));
  try {
    for (const name of ['app', 'wiki', 'CLAUDE.md']) {
      fs.cpSync(path.join(sampleDir, name), path.join(dir, name), { recursive: true, filter: (src) => !/node_modules|[\\/]dist([\\/]|$)/.test(src) });
    }
    const toLf = (target) => {
      for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
        const full = path.join(target, entry.name);
        if (entry.isDirectory()) toLf(full);
        else fs.writeFileSync(full, lf(fs.readFileSync(full, 'utf8')));
      }
    };
    toLf(dir);
    const git = (...args) => {
      const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
      if (r.status !== 0) throw new Error(`git ${args[0]} failed: ${r.stderr}`);
    };
    for (const args of [['init', '-q', '-b', 'sample'], ['config', 'user.name', 'testuser'], ['config', 'user.email', 'testuser@example.com'], ['config', 'core.autocrlf', 'false'], ['add', '-A'], ['commit', '-q', '-m', 'baseline'], ['am', '--quiet', path.join(sampleDir, patch)]]) git(...args);
    return lf(fs.readFileSync(path.join(dir, testFile), 'utf8'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// Number of tests in a vitest file (it( calls at the start of a line).
export const countTests = (text) => (text.match(/^\s*(?:it|test)\(/gm) ?? []).length;

// "Tests  2 failed | 38 passed (40)" -> { passed: 38, failed: 2 }; null when the line is absent.
export function parseCounts(output) {
  const m = /Tests\s+(?:(\d+) failed \| )?(\d+) passed/.exec(stripAnsi(output));
  return m ? { passed: Number(m[2]), failed: Number(m[1] ?? 0) } : null;
}

export function ticked(tasksText) {
  const marks = [...tasksText.matchAll(/^- \[([ xX])\] /gm)].map((m) => m[1] !== ' ');
  return { total: marks.length, done: marks.filter(Boolean).length };
}

export const HELD_OUT_NAME = 'streak.heldout.test.ts';

// runDir is the run's mock repo. caseDef holds slice ("habits/streaks") and heldOut { patch, testFile }.
// The held-out file is copied in under a new name, so the model's own tests are not replaced.
export async function scoreApply({ runDir, exec, caseDef, heldOutText }) {
  const appDir = path.join(runDir, 'app');
  const [backlog, slice] = caseDef.slice.split('/');
  const build = await exec({ command: 'npm', args: ['run', 'build'], cwd: appDir });
  const buildPart = build.status === 0 ? 1 : 0;

  const tasksFile = path.join(runDir, '.plans', backlog, 'slices', slice, 'tasks.md');
  const t = fs.existsSync(tasksFile) ? ticked(fs.readFileSync(tasksFile, 'utf8')) : { total: 0, done: 0 };
  const tasksPart = t.total === 0 ? 0 : t.done / t.total;

  const text = heldOutText ?? heldOutTestText({ patch: caseDef.heldOut.patch, testFile: caseDef.heldOut.testFile });
  const total = countTests(text);
  fs.writeFileSync(path.join(appDir, 'src', HELD_OUT_NAME), text);
  const run = await exec({ command: 'npm', args: ['test', '--', `src/${HELD_OUT_NAME}`], cwd: appDir });
  const counts = parseCounts(`${run.stdout ?? ''}\n${run.stderr ?? ''}`);
  // A file that fails to load (the code it imports is missing) reports no counts, so no held-out test passed.
  const heldOutPart = counts && total > 0 ? Math.min(1, counts.passed / total) : 0;

  const quality = (buildPart + tasksPart + heldOutPart) / 3;
  return { quality, parts: { build: buildPart, tasks: tasksPart, heldOut: heldOutPart }, detail: { tasksTicked: `${t.done}/${t.total}`, heldOutPassed: counts ? `${counts.passed}/${total}` : `0/${total}` } };
}
