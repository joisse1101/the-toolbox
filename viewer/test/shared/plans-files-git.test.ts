import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PLANS_FILES, gitignoreBlock } from '#shared/skill-support/plans-files.ts';

// "Status matches the table": a mock .plans tree with one file per row, the printed block as .gitignore, and real git.
// The mock repo is its own git repo under the OS temp folder, because git ignores the project's .scratch/.
const DATA_FOLDER_PREFIX = '<data folder>/';
// Where a row's file sits in the mock tree, relative to the repo: directly in `.plans/` or inside the backlog `b1`.
const mockPath = (row: { path: string }): string => (row.path.startsWith(DATA_FOLDER_PREFIX)
  ? `.plans/${row.path.slice(DATA_FOLDER_PREFIX.length)}`
  : `.plans/b1/${row.path.replace(/<slice>/g, 's1')}`);
// The files of a folder row: a packed canvas folder (screen, runtime, record) and an older slice's copy directly in it.
const FOLDER_FILES = ['mock-pages/a.dc.html', 'mock-pages/_runtime/support.js', 'mock-pages/pack.json', 'a.html'];
const git = (cwd: string, ...args: string[]) => {
  const run = spawnSync('git', args, { cwd, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  return run.stdout;
};

test('git status lists exactly the committed and user decides files of a mock .plans tree', () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'plans-files-git-'));
  try {
    git(repo, 'init', '--quiet');
    fs.writeFileSync(path.join(repo, '.gitignore'), gitignoreBlock({ dataDir: path.join(repo, '.plans'), root: repo })!);
    for (const row of PLANS_FILES) {
      // A folder row (a path ending in `/`) gets the files of a packed design folder.
      const files = row.path.endsWith('/') ? FOLDER_FILES.map((name) => `${mockPath(row)}${name}`) : [mockPath(row)];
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
      // A committed folder row lists every file in it.
      .flatMap((row) => (row.path.endsWith('/') ? FOLDER_FILES.map((name) => `${mockPath(row)}${name}`) : [mockPath(row)])).sort();
    assert.deepEqual(listed, expected);
    assert.equal(expected.length, 16);
    for (const name of FOLDER_FILES) {
      const rel = `.plans/b1/slices/s1/designs/${name}`;
      assert.ok(listed.includes(rel), `${rel} is untracked and not ignored`);
    }
    assert.ok(listed.includes('.plans/lexicon.csv'), 'the shared lexicon.csv is untracked and not ignored');
    assert.ok(!listed.includes('.plans/lexicon-suggestions.csv'), 'the shared suggestions file is ignored');
    assert.ok(listed.includes('.plans/b1/design-index.csv'), 'design-index.csv is untracked and not ignored');
    assert.ok(!listed.includes('.plans/b1/designs.json'), 'designs.json is ignored');
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
  }
});

test('the ignore line of an older block hides a raw copy directly in designs/ and reaches no canvas folder', () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'plans-files-git-'));
  try {
    git(repo, 'init', '--quiet');
    const block = gitignoreBlock({ dataDir: path.join(repo, '.plans'), root: repo })!;
    fs.writeFileSync(path.join(repo, '.gitignore'), `${block.trimEnd()}\n.plans/*/slices/*/designs/*.dc.html\n`);
    const designs = path.join(repo, '.plans', 'b1', 'slices', 's1', 'designs');
    fs.mkdirSync(path.join(designs, 'mock-pages'), { recursive: true });
    for (const name of ['a.dc.html', 'mock-pages/a.dc.html']) fs.writeFileSync(path.join(designs, name), 'x\n');
    const status = git(repo, 'status', '--porcelain', '--untracked-files=all');
    assert.ok(status.includes('designs/mock-pages/a.dc.html'), 'the packed screen is untracked and not ignored');
    assert.ok(!status.includes('designs/a.dc.html'), 'the raw copy stays ignored');
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
  }
});
