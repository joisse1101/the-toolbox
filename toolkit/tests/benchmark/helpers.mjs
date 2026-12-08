// Shared by the benchmark tests: paths, a scratch folder under the repo's .scratch/ (git ignores it), and a stub for the runner's exec.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const TOOLKIT = path.resolve(HERE, '..', '..');
export const REPO = path.resolve(TOOLKIT, '..');
export const FIXTURES = path.join(TOOLKIT, 'tests', 'fixtures', 'benchmark');

export function scratchDir(prefix = 'benchmark-test-') {
  const base = path.join(REPO, '.scratch');
  fs.mkdirSync(base, { recursive: true });
  return fs.mkdtempSync(path.join(base, prefix));
}

export const fixture = (...parts) => fs.readFileSync(path.join(FIXTURES, ...parts), 'utf8');

// A replacement for exec that records its calls and answers from `respond(call)`. It starts no process.
export function stubExec(respond) {
  const calls = [];
  const exec = async (call) => {
    calls.push(call);
    return respond ? respond(call) : { status: 0, stdout: '', stderr: '', aborted: false };
  };
  exec.calls = calls;
  return exec;
}
