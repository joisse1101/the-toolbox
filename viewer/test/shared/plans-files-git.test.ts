import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLANS_FILES, gitignoreBlock } from '#shared/skill-support/plans-files.ts';

// "Status matches the table": a mock .plans tree with one file per row, the printed block as .gitignore, and real git.
// The mock repo is its own git repo under the project's .scratch/, so git applies its .gitignore and not the outer one.
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DATA_FOLDER_PREFIX = '<data folder>/';
// Where a row's file sits in the mock tree, relative to the repo: directly in `.plans/` or inside the backlog `b1`.
const mockPath = (row: { path: string }): string => (row.path.startsWith(DATA_FOLDER_PREFIX)
  ? `.plans/${row.path.slice(DATA_FOLDER_PREFIX.length)}`
  : `.plans/b1/${row.path.replace(/<slice>/g, 's1')}`);
const FOLDER_CLEAN_COPY = 'a.html';
const FOLDER_RAW_COPY = 'c.dc.html';
const git = (cwd: string, ...args: string[]) => {
  const run = spawnSync('git', args, { cwd, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  return run.stdout;
};

test('git status lists exactly the committed and user decides files of a mock .plans tree', () => {
  const scratch = path.join(REPO_ROOT, '.scratch');
  fs.mkdirSync(scratch, { recursive: true });
  const repo = fs.mkdtempSync(path.join(scratch, 'plans-files-git-'));
  try {
    git(repo, 'init', '--quiet');
    fs.writeFileSync(path.join(repo, '.gitignore'), gitignoreBlock({ dataDir: path.join(repo, '.plans'), root: repo })!);
    for (const row of PLANS_FILES) {
      // A folder row (a path ending in `/`) gets a clean copy and a raw `.dc.html` copy inside it.
      const files = row.path.endsWith('/') ? [FOLDER_CLEAN_COPY, FOLDER_RAW_COPY].map((name) => `${mockPath(row)}${name}`) : [mockPath(row)];
      for (const rel of files) {
        const file = path.join(repo, ...rel.split('/'));
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, 'x\n');
      }
    }
    const listed = git(repo, 'status', '--porcelain', '--untracked-files=all').split('\n').filter(Boolean)
      .map((line) => line.slice(3)).filter((file) => file !== '.gitignore').sort();
    const expected = PLANS_FILES
      .filter((row) => row.lifecycle.includes('committed') || row.lifecycle.includes('user decides'))
      // A committed folder row lists its clean copy only; the raw copy is ignored.
      .map((row) => (row.path.endsWith('/') ? `${mockPath(row)}${FOLDER_CLEAN_COPY}` : mockPath(row))).sort();
    assert.deepEqual(listed, expected);
    assert.equal(expected.length, 11);
    assert.ok(listed.includes('.plans/b1/slices/s1/designs/a.html'), 'a.html in designs/ is untracked and not ignored');
    assert.ok(!listed.includes('.plans/b1/slices/s1/designs/c.dc.html'), 'c.dc.html in designs/ is ignored');
    const ignored = spawnSync('git', ['check-ignore', '--quiet', '.plans/b1/slices/s1/designs/c.dc.html'], { cwd: repo });
    assert.equal(ignored.status, 0, 'git check-ignore reports c.dc.html as ignored');
    const notIgnored = spawnSync('git', ['check-ignore', '--quiet', '.plans/b1/slices/s1/designs/a.html'], { cwd: repo });
    assert.equal(notIgnored.status, 1, 'git check-ignore does not report a.html');
    assert.ok(listed.includes('.plans/lexicon.csv'), 'the shared lexicon.csv is untracked and not ignored');
    assert.ok(!listed.includes('.plans/lexicon-suggestions.csv'), 'the shared suggestions file is ignored');
    assert.ok(listed.includes('.plans/b1/design-index.csv'), 'design-index.csv is untracked and not ignored');
    assert.ok(!listed.includes('.plans/b1/designs.json'), 'designs.json is ignored');
  } finally {
    fs.rmSync(repo, { recursive: true });
  }
});
