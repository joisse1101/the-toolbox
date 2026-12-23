// A temp project holding the sample backlog and a draft folder of the mock slice, for the tests of --draft and --compare.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { sampleTree, slicesPath, SAMPLE_SLICE } from './backlog-tree.mjs';
import { tempProject } from './temp-project.mjs';

export const SCOPE = { type: 'feature', epic: 'Habit tracking', feature: 'Streaks' };
export const PAIRS = [{ id: 'H1-HT-0001', title: 'See the current streak' }, { id: 'H1-HT-0002', title: 'See the best streak' }];
export const SLICE_JSON = { slice: 'streaks', scope: SCOPE, stories: PAIRS };
export const DRAFT = path.join('.scratch', 'plan', 'sample', 'streaks');
export const fixtureText = (name) => fs.readFileSync(path.join(SAMPLE_SLICE, name), 'utf8').replace(/\r\n/g, '\n');
export const fixtureFiles = () => ['UC-streaks.md', 'tasks.md'].map((name) => ({ name, content: fixtureText(name) }));

// Writes (or overwrites) a draft folder under `dir`; `sliceJson` is an object or raw text.
export function putDraft(dir, { sliceJson = SLICE_JSON, files = fixtureFiles() } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'slice.json'), typeof sliceJson === 'string' ? sliceJson : JSON.stringify(sliceJson));
  for (const { name, content } of files) fs.writeFileSync(path.join(dir, name), content);
  return dir;
}

// -> { projectDir, dataDir, draftDir, sliceDir, sliceRoot } with the draft written to `DRAFT` of the project.
export function draftProject(draft) {
  const { cwd: projectDir, dataDir } = tempProject();
  sampleTree({ into: dataDir });
  const draftDir = putDraft(path.join(projectDir, DRAFT), draft);
  return { projectDir, dataDir, draftDir, sliceRoot: slicesPath(dataDir, 'sample'), sliceDir: path.join(slicesPath(dataDir, 'sample'), 'streaks') };
}

// Runs a script of the skill copy from the project folder. `input` is standard input text (empty by default).
export const runScript = (copy, projectDir, script, args, input = '') =>
  spawnSync(process.execPath, [path.join(copy.dir, script), ...args], { cwd: projectDir, input, encoding: 'utf8' });

export const snapshot = (dir) => Object.fromEntries(fs.readdirSync(dir).sort().map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')]));
