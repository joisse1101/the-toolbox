// The benchmark costs real money, so nothing may start it: no package.json script, workflow or command file names the runner.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { findRunnerReferences } from '../../benchmark/lib/not-wired.mjs';
import { REPO, scratchDir } from './helpers.mjs';

function tempRoot(files) {
  const root = scratchDir('not-wired-');
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  }
  return root;
}

const clean = { 'package.json': '{"scripts":{"test":"node --test"}}', '.github/workflows/ci.yml': 'run: npm test\n', 'toolkit/commands/jois-code/x.md': 'Run the tests.\n' };

test('nothing in the repo references the runner', () => {
  assert.deepEqual(findRunnerReferences(REPO), []);
});

test('a clean temporary copy has no reference, and a package.json script that names the runner is found', () => {
  const root = tempRoot({ ...clean, 'viewer/package.json': '{"scripts":{"bench":"node ../toolkit/benchmark/run-benchmark.mjs --yes"}}' });
  try {
    assert.deepEqual(findRunnerReferences(root), [{ file: 'viewer/package.json', where: 'script bench' }]);
    fs.rmSync(path.join(root, 'viewer'), { recursive: true, force: true });
    assert.deepEqual(findRunnerReferences(root), []);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('a workflow that names the runner is found', () => {
  const root = tempRoot({ ...clean, '.github/workflows/bench.yml': 'run: node toolkit/benchmark/run-benchmark.mjs --yes\n' });
  try {
    assert.deepEqual(findRunnerReferences(root), [{ file: '.github/workflows/bench.yml', where: 'file text' }]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('a command file that names the runner is found', () => {
  const root = tempRoot({ ...clean, 'toolkit/commands/jois-code/bench.md': 'Run `node toolkit/benchmark/run-benchmark.mjs`.\n' });
  try {
    assert.deepEqual(findRunnerReferences(root), [{ file: 'toolkit/commands/jois-code/bench.md', where: 'file text' }]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('node_modules and .scratch are not scanned, and a script that does not name the runner is fine', () => {
  const root = tempRoot({ ...clean, 'node_modules/x/package.json': '{"scripts":{"a":"run-benchmark"}}', '.scratch/y/package.json': '{"scripts":{"a":"run-benchmark"}}', 'z/package.json': '{"scripts":{"a":"echo benchmark"}}' });
  try {
    assert.deepEqual(findRunnerReferences(root), []);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
