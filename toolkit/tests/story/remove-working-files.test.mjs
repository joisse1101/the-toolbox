import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// "The slice is reduced to its record": remove-working-files.mjs deletes only the seven working files, only when the slice
// holds ARCHIVED.md, says which are tracked by git, keeps every other file and deletes nothing with --check.
// Each test works on a temp copy of the habits fixture, kept under .scratch/ and made a git repository of its own, so the
// backup lands in that repository and never in this one's git folder.
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SCRIPT = path.join(REPO, 'toolkit', 'skills', 'jois-story-plan', 'remove-working-files.mjs');
const FIXTURE = path.join(REPO, 'toolkit', 'tests', 'story', 'fixtures', 'habits');
const scratch = path.join(REPO, '.scratch');
fs.mkdirSync(scratch, { recursive: true });

const WORKING = ['UC-streaks.md', 'tasks.md', 'review.md', 'validation.md', 'validation.partial.md', 'decisions.md', 'review-comments.md'];

// A project folder with .plans/habits/ copied from the fixture, a config naming it, and the slice's extra files.
function project({ archived = true, extra = [], repository = true } = {}) {
  const root = fs.mkdtempSync(path.join(scratch, 'remove-working-files-'));
  const dataDir = path.join(root, '.plans');
  fs.cpSync(FIXTURE, path.join(dataDir, 'habits'), { recursive: true });
  const sliceDir = path.join(dataDir, 'habits', 'slices', 'streaks');
  const config = path.join(root, 'planner.config.yaml');
  fs.writeFileSync(config, `dataDir: ${JSON.stringify(dataDir)}\n`);
  for (const name of ['review.md', 'validation.md', 'validation.partial.md', 'decisions.md', 'review-comments.md', ...extra]) fs.writeFileSync(path.join(sliceDir, name), `${name}\n`);
  if (archived) fs.writeFileSync(path.join(sliceDir, 'ARCHIVED.md'), '# Archived: habits/streaks\n');
  const p = { root, sliceDir, config };
  if (repository) assert.equal(git(p, ['init', '-q']).status, 0);
  return p;
}

// GIT_CEILING_DIRECTORIES stops git from finding this repository above a temp project that has none of its own.
const env = (p) => ({ ...process.env, PLANNER_CONFIG: p.config, GIT_CEILING_DIRECTORIES: scratch });
const run = (p, args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: p.root, encoding: 'utf8', env: env(p) });
const git = (p, args) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd: p.root, encoding: 'utf8', env: env(p) });
const backupDir = (p) => path.join(p.root, '.git', 'jois-slice-backups', 'habits', 'streaks');
const names = (p) => fs.readdirSync(p.sliceDir).sort();
const cleanup = (p) => fs.rmSync(p.root, { recursive: true });

test('it refuses a slice with no ARCHIVED.md and deletes nothing', () => {
  const p = project({ archived: false });
  try {
    const before = names(p);
    const result = run(p, ['habits', 'streaks']);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /holds no ARCHIVED\.md/);
    assert.equal(result.stdout, '');
    assert.deepEqual(names(p), before);
  } finally {
    cleanup(p);
  }
});

test('it deletes the seven working files of an untracked slice and keeps ARCHIVED.md and source.json', () => {
  const p = project();
  try {
    const result = run(p, ['habits', 'streaks']);
    assert.equal(result.status, 0, result.stderr);
    for (const name of WORKING) assert.match(result.stdout, new RegExp(`^deleted: ${name.replace('.', '\\.')} \\(untracked\\)$`, 'm'));
    assert.deepEqual(names(p), ['ARCHIVED.md', 'source.json']);
  } finally {
    cleanup(p);
  }
});

test('--check prints the same list and deletes nothing', () => {
  const p = project();
  try {
    const before = names(p);
    const result = run(p, ['habits', 'streaks', '--check']);
    assert.equal(result.status, 0, result.stderr);
    for (const name of WORKING) assert.ok(result.stdout.includes(`would delete: ${name} (untracked)`), result.stdout);
    assert.doesNotMatch(result.stdout, /^deleted:/m);
    assert.deepEqual(names(p), before);
  } finally {
    cleanup(p);
  }
});

test('it marks a file tracked when git lists it and untracked when it does not', () => {
  const p = project();
  try {
    assert.equal(git(p, ['add', '-f', '--', '.plans/habits/slices/streaks/tasks.md','.plans/habits/slices/streaks/UC-streaks.md']).status, 0);
    assert.equal(git(p, ['commit', '-q', '-m', 'plan']).status, 0);
    const result = run(p, ['habits', 'streaks']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^deleted: tasks\.md \(tracked\)$/m);
    assert.match(result.stdout, /^deleted: UC-streaks\.md \(tracked\)$/m);
    assert.match(result.stdout, /^deleted: review\.md \(untracked\)$/m);
    assert.match(result.stdout, /^deleted: validation\.md \(untracked\)$/m);
    assert.deepEqual(names(p), ['ARCHIVED.md', 'source.json']);
  } finally {
    cleanup(p);
  }
});

test('it names and keeps a file that is not a working file', () => {
  const p = project({ extra: ['notes.md'] });
  try {
    const result = run(p, ['habits', 'streaks']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^kept: notes\.md \(not a working file\)$/m);
    assert.deepEqual(names(p), ['ARCHIVED.md', 'notes.md', 'source.json']);
  } finally {
    cleanup(p);
  }
});

test('it deletes nothing from a reduced slice and still succeeds', () => {
  const p = project();
  try {
    assert.equal(run(p, ['habits', 'streaks']).status, 0);
    const again = run(p, ['habits', 'streaks']);
    assert.equal(again.status, 0, again.stderr);
    assert.match(again.stdout, /no working files present/);
    assert.deepEqual(names(p), ['ARCHIVED.md', 'source.json']);
  } finally {
    cleanup(p);
  }
});

test('it refuses a slice name that is not a slug and a wrong argument count', () => {
  const p = project();
  try {
    const bad = run(p, ['habits', '../streaks']);
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /lowercase slug/);
    const usage = run(p, ['habits']);
    assert.equal(usage.status, 2);
    assert.match(usage.stderr, /Usage:/);
  } finally {
    cleanup(p);
  }
});

test('--check lists review-comments.md as untracked or tracked and the delete removes it', () => {
  const p = project();
  try {
    const check = run(p, ['habits', 'streaks', '--check']);
    assert.equal(check.status, 0, check.stderr);
    assert.match(check.stdout, /^would delete: review-comments\.md \((un)?tracked\)$/m);
    assert.ok(names(p).includes('review-comments.md'));
    const result = run(p, ['habits', 'streaks']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^deleted: review-comments\.md \(untracked\)$/m);
    assert.ok(!names(p).includes('review-comments.md'));
  } finally {
    cleanup(p);
  }
});

// A designs/ folder of mock artboard copies, saved by jois-story-plan.
const withDesigns = (p) => {
  fs.mkdirSync(path.join(p.sliceDir, 'designs'));
  for (const name of ['mock-a.dc.html', 'mock-b.html', 'mock-c.dc.html']) fs.writeFileSync(path.join(p.sliceDir, 'designs', name), `${name}\n`);
};

test('it lists the designs/ folder with each file inside and deletes the folder recursively', () => {
  const p = project();
  try {
    withDesigns(p);
    fs.mkdirSync(path.join(p.sliceDir, 'designs', 'nested'));
    fs.writeFileSync(path.join(p.sliceDir, 'designs', 'nested', 'x.png'), 'x');
    const result = run(p, ['habits', 'streaks']);
    assert.equal(result.status, 0, result.stderr);
    for (const name of ['mock-a.dc.html', 'mock-b.html', 'mock-c.dc.html', 'nested/x.png']) assert.ok(result.stdout.includes(`deleted: designs/${name} (untracked)`), result.stdout);
    assert.deepEqual(names(p), ['ARCHIVED.md', 'source.json']);
  } finally {
    cleanup(p);
  }
});

test('--check lists the designs/ files and leaves the folder whole', () => {
  const p = project();
  try {
    withDesigns(p);
    const result = run(p, ['habits', 'streaks', '--check']);
    assert.equal(result.status, 0, result.stderr);
    for (const name of ['mock-a.dc.html', 'mock-b.html', 'mock-c.dc.html']) assert.ok(result.stdout.includes(`would delete: designs/${name} (untracked)`), result.stdout);
    assert.doesNotMatch(result.stdout, /^deleted:/m);
    assert.deepEqual(fs.readdirSync(path.join(p.sliceDir, 'designs')).sort(), ['mock-a.dc.html', 'mock-b.html', 'mock-c.dc.html']);
  } finally {
    cleanup(p);
  }
});

test('it marks a tracked designs/ file tracked', () => {
  const p = project();
  try {
    withDesigns(p);
    assert.equal(git(p, ['add', '-f', '--', '.plans/habits/slices/streaks/designs/mock-a.dc.html']).status, 0);
    assert.equal(git(p, ['commit', '-q', '-m', 'plan']).status, 0);
    const result = run(p, ['habits', 'streaks']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^deleted: designs\/mock-a\.dc\.html \(tracked\)$/m);
    assert.match(result.stdout, /^deleted: designs\/mock-b\.html \(untracked\)$/m);
  } finally {
    cleanup(p);
  }
});

test('--restore brings back every untracked file, the designs/ copies included', () => {
  const p = project();
  try {
    withDesigns(p);
    const before = names(p);
    assert.equal(run(p, ['habits', 'streaks']).status, 0);
    const result = run(p, ['habits', 'streaks', '--restore']);
    assert.equal(result.status, 0, result.stderr);
    for (const name of [...WORKING, 'designs/mock-b.html']) assert.ok(result.stdout.includes(`restored: ${name}`), result.stdout);
    assert.deepEqual(names(p), before);
    assert.deepEqual(fs.readdirSync(path.join(p.sliceDir, 'designs')).sort(), ['mock-a.dc.html', 'mock-b.html', 'mock-c.dc.html']);
    assert.equal(fs.readFileSync(path.join(p.sliceDir, 'designs', 'mock-b.html'), 'utf8'), 'mock-b.html\n');
  } finally {
    cleanup(p);
  }
});

test('a failed backup deletes nothing and says why', () => {
  const p = project();
  try {
    // A file where the backup folder belongs makes the copy fail.
    fs.writeFileSync(path.join(p.root, '.git', 'jois-slice-backups'), 'in the way\n');
    withDesigns(p);
    const before = names(p);
    const result = run(p, ['habits', 'streaks']);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /^Nothing was deleted: the backup to .* failed: /);
    assert.equal(result.stdout, '');
    assert.deepEqual(names(p), before);
  } finally {
    cleanup(p);
  }
});

test('outside a git repository it deletes nothing and restores nothing, while --check still works', () => {
  const p = project({ repository: false });
  try {
    const before = names(p);
    const result = run(p, ['habits', 'streaks']);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /^Nothing was deleted: .* is in no git repository/);
    const restore = run(p, ['habits', 'streaks', '--restore']);
    assert.equal(restore.status, 1);
    assert.match(restore.stderr, /^Nothing was restored: .* is in no git repository/);
    assert.equal(run(p, ['habits', 'streaks', '--check']).status, 0);
    assert.deepEqual(names(p), before);
  } finally {
    cleanup(p);
  }
});

test('a second delete with fewer files keeps the older files in the backup', () => {
  const p = project();
  try {
    assert.equal(run(p, ['habits', 'streaks']).status, 0);
    fs.writeFileSync(path.join(p.sliceDir, 'tasks.md'), 'redrawn\n');
    assert.equal(run(p, ['habits', 'streaks']).status, 0);
    assert.deepEqual(fs.readdirSync(backupDir(p)).sort(), [...WORKING].sort());
    assert.equal(fs.readFileSync(path.join(backupDir(p), 'tasks.md'), 'utf8'), 'redrawn\n');
  } finally {
    cleanup(p);
  }
});

test('--restore leaves a newer file as it is and writes only the missing ones', () => {
  const p = project();
  try {
    assert.equal(run(p, ['habits', 'streaks']).status, 0);
    fs.writeFileSync(path.join(p.sliceDir, 'tasks.md'), 'redrawn\n');
    const result = run(p, ['habits', 'streaks', '--restore']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^kept: tasks\.md \(already there\)$/m);
    assert.match(result.stdout, /^restored: review\.md$/m);
    assert.equal(fs.readFileSync(path.join(p.sliceDir, 'tasks.md'), 'utf8'), 'redrawn\n');
  } finally {
    cleanup(p);
  }
});

test('--restore fails when there is no backup', () => {
  const p = project();
  try {
    const result = run(p, ['habits', 'streaks', '--restore']);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /^Nothing was restored: there is no backup of habits\/streaks in /);
    assert.equal(result.stdout, '');
  } finally {
    cleanup(p);
  }
});

test('a worktree shares the backup of its main checkout', () => {
  const p = project();
  try {
    assert.equal(git(p, ['add', '-f', '--', '.plans', 'planner.config.yaml']).status, 0);
    assert.equal(git(p, ['commit', '-q', '-m', 'plan']).status, 0);
    assert.equal(git(p, ['worktree', 'add', '-q', 'tree']).status, 0);
    const tree = { ...p, root: path.join(p.root, 'tree'), config: path.join(p.root, 'tree', 'planner.config.yaml') };
    tree.sliceDir = path.join(tree.root, '.plans', 'habits', 'slices', 'streaks');
    fs.writeFileSync(tree.config, `dataDir: ${JSON.stringify(path.join(tree.root, '.plans'))}\n`);
    const result = run(tree, ['habits', 'streaks']);
    assert.equal(result.status, 0, result.stderr);
    assert.ok(fs.existsSync(path.join(backupDir(p), 'tasks.md')));
  } finally {
    cleanup(p);
  }
});

test('another subfolder is named, kept whole and not entered', () => {
  const p = project();
  try {
    withDesigns(p);
    fs.mkdirSync(path.join(p.sliceDir, 'extras'));
    fs.writeFileSync(path.join(p.sliceDir, 'extras', 'keep.md'), 'keep\n');
    const result = run(p, ['habits', 'streaks']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^kept: extras\/ \(not a working file\)$/m);
    assert.doesNotMatch(result.stdout, /keep\.md/);
    assert.deepEqual(names(p), ['ARCHIVED.md', 'extras', 'source.json']);
    assert.deepEqual(fs.readdirSync(path.join(p.sliceDir, 'extras')), ['keep.md']);
  } finally {
    cleanup(p);
  }
});

// The slice reduced, then moved to slices/archived/ as move-archived-slices.mjs leaves it.
function movedSlice(p) {
  assert.equal(run(p, ['habits', 'streaks']).status, 0);
  const archived = path.join(path.dirname(p.sliceDir), 'archived', 'streaks');
  fs.mkdirSync(path.dirname(archived), { recursive: true });
  fs.renameSync(p.sliceDir, archived);
  return archived;
}

test('--restore moves an archived slice back to slices/ and restores its files there', () => {
  const p = project();
  try {
    const before = names(p);
    const archived = movedSlice(p);
    const result = run(p, ['habits', 'streaks', '--restore']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^moved: habits\/slices\/archived\/streaks -> habits\/slices\/streaks$/m);
    assert.match(result.stdout, /^restored: tasks\.md$/m);
    assert.deepEqual(names(p), before);
    assert.equal(fs.existsSync(archived), false);
  } finally {
    cleanup(p);
  }
});

test('--restore with no backup moves nothing', () => {
  const p = project();
  try {
    const archived = movedSlice(p);
    fs.rmSync(backupDir(p), { recursive: true });
    const result = run(p, ['habits', 'streaks', '--restore']);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /^Nothing was restored: there is no backup of habits\/streaks in /);
    assert.deepEqual(fs.readdirSync(archived).sort(), ['ARCHIVED.md', 'source.json']);
    assert.equal(fs.existsSync(p.sliceDir), false);
  } finally {
    cleanup(p);
  }
});

test('--restore moves nothing over a leftover folder that holds a file', () => {
  const p = project();
  try {
    const archived = movedSlice(p);
    fs.mkdirSync(p.sliceDir);
    fs.writeFileSync(path.join(p.sliceDir, 'decisions.md'), 'local\n');
    const result = run(p, ['habits', 'streaks', '--restore']);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /^Nothing was restored: streaks was not moved: .* already holds decisions\.md/);
    assert.deepEqual(names(p), ['decisions.md']);
    assert.deepEqual(fs.readdirSync(archived).sort(), ['ARCHIVED.md', 'source.json']);
  } finally {
    cleanup(p);
  }
});

test('the files of a pack in folders below designs/ are backed up, deleted and restored', () => {
  const p = project();
  try {
    const packed = ['designs/mock-pages/pack.json', 'designs/mock-pages/mock-settings.dc.html', 'designs/mock-pages/_runtime/support.js'];
    for (const name of packed) {
      fs.mkdirSync(path.dirname(path.join(p.sliceDir, name)), { recursive: true });
      fs.writeFileSync(path.join(p.sliceDir, name), `${name}\n`);
    }
    const result = run(p, ['habits', 'streaks']);
    assert.equal(result.status, 0, result.stderr);
    for (const name of packed) assert.ok(result.stdout.includes(`deleted: ${name} (untracked)`), result.stdout);
    assert.deepEqual(names(p), ['ARCHIVED.md', 'source.json']);
    for (const name of packed) assert.equal(fs.readFileSync(path.join(backupDir(p), name), 'utf8'), `${name}\n`);
    const restore = run(p, ['habits', 'streaks', '--restore']);
    assert.equal(restore.status, 0, restore.stderr);
    for (const name of packed) {
      assert.ok(restore.stdout.includes(`restored: ${name}`), restore.stdout);
      assert.equal(fs.readFileSync(path.join(p.sliceDir, name), 'utf8'), `${name}\n`);
    }
  } finally {
    cleanup(p);
  }
});
