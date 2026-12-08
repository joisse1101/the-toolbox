// The apply scorer. Quality is the mean of three parts, each 0 to 1: the app's build passes, the tasks of the slice are ticked,
// and the held-out tests pass against the model's code. The checks run through `exec` (npm) and read files; the model's own claim is never read.
import fs from 'node:fs';
import path from 'node:path';
import { BENCHMARK_DIR } from './paths.mjs';

const lf = (t) => t.replace(/\r\n/g, '\n');
const stripAnsi = (t) => t.replace(/\u001b\[[0-9;]*m/g, '');

// The held-out test file of the case: a committed file curated from the sample's reference build (see apply.json "heldOut").
// `file` is relative to the benchmark folder. Returns the text with LF endings.
export function heldOutTestText({ file }) {
  return lf(fs.readFileSync(path.join(BENCHMARK_DIR, file), 'utf8'));
}

// Vitest's summary line, "Tests  2 failed | 38 passed (40)" (any order of the parts) -> { passed: 38, failed: 2, total: 40 }.
// The total is the number in brackets, so parameterised tests count as vitest expanded them. Null when the line is absent.
export function parseCounts(output) {
  const line = /^\s*Tests\s+(.*)$/m.exec(stripAnsi(output));
  if (!line) return null;
  const part = (word) => Number(new RegExp(String.raw`(\d+) ${word}`).exec(line[1])?.[1] ?? 0);
  const passed = part('passed');
  const failed = part('failed');
  const total = Number(/\((\d+)\)/.exec(line[1])?.[1] ?? passed + failed);
  return { passed, failed, total };
}

export function ticked(tasksText) {
  const marks = [...tasksText.matchAll(/^- \[([ xX])\] /gm)].map((m) => m[1] !== ' ');
  return { total: marks.length, done: marks.filter(Boolean).length };
}

export const HELD_OUT_NAME = 'streak.heldout.test.ts';

// runDir is the run's mock repo. caseDef holds slice ("habits/streaks") and heldOut { file, why }.
// The held-out file is copied in under a new name, so the model's own tests are not replaced.
export async function scoreApply({ runDir, exec, caseDef, heldOutText }) {
  const appDir = path.join(runDir, 'app');
  const [backlog, slice] = caseDef.slice.split('/');
  const build = await exec({ command: 'npm', args: ['run', 'build'], cwd: appDir });
  const buildPart = build.status === 0 ? 1 : 0;

  const tasksFile = path.join(runDir, '.plans', backlog, 'slices', slice, 'tasks.md');
  const t = fs.existsSync(tasksFile) ? ticked(fs.readFileSync(tasksFile, 'utf8')) : { total: 0, done: 0 };
  const tasksPart = t.total === 0 ? 0 : t.done / t.total;

  const text = heldOutText ?? heldOutTestText({ file: caseDef.heldOut.file });
  fs.writeFileSync(path.join(appDir, 'src', HELD_OUT_NAME), text);
  const run = await exec({ command: 'npm', args: ['test', '--', `src/${HELD_OUT_NAME}`], cwd: appDir });
  const counts = parseCounts(`${run.stdout ?? ''}\n${run.stderr ?? ''}`);
  // The part is passed over total as vitest counted them in this run. A file that fails to load (the code it imports is missing) has no
  // summary line or a total of 0, so no held-out test passed.
  const heldOutPart = counts && counts.total > 0 ? Math.min(1, counts.passed / counts.total) : 0;

  const quality = (buildPart + tasksPart + heldOutPart) / 3;
  return { quality, parts: { build: buildPart, tasks: tasksPart, heldOut: heldOutPart }, detail: { tasksTicked: `${t.done}/${t.total}`, heldOutPassed: counts ? `${counts.passed}/${counts.total}` : '0/0' } };
}
