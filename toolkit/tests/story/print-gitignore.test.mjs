import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

// "A gitignore block is printed from the table": print-gitignore.mjs prints it and writes nothing, and every skill's
// init-plans.mjs prints it after its "Created" line. The scripts run from the skill folders themselves (no Mermaid needed).
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SKILLS = path.join(REPO, 'toolkit', 'skills');
const scratch = path.join(REPO, '.scratch');
fs.mkdirSync(scratch, { recursive: true });
const temp = () => fs.mkdtempSync(path.join(scratch, 'print-gitignore-'));
const run = (script, cwd, env = {}) => spawnSync(process.execPath, [script], { cwd, encoding: 'utf8', env: { ...process.env, PLANNER_CONFIG: '', ...env } });
const lf = (text) => text.replace(/\r\n/g, '\n');

const PRINT = path.join(SKILLS, 'jois-story-plan', 'print-gitignore.mjs');
const PLANS_BLOCK_START = '# planner data: committed files only (printed by jois-story-plan/print-gitignore.mjs)\n!.plans/\n.plans/*\n';

test('print-gitignore prints the block for .plans and writes nothing', () => {
  const cwd = temp();
  try {
    fs.mkdirSync(path.join(cwd, '.plans'));
    const result = run(PRINT, cwd);
    assert.equal(result.status, 0, result.stderr);
    const out = lf(result.stdout);
    assert.ok(out.startsWith(PLANS_BLOCK_START), out);
    assert.match(out, /^!\.plans\/\*\/slices\/\*\/ARCHIVED\.md$/m);
    assert.match(out, /^\.plans\/\*\/slices\/\*\/\*$/m);
    assert.deepEqual(fs.readdirSync(cwd), ['.plans']);
    assert.deepEqual(fs.readdirSync(path.join(cwd, '.plans')), []);
  } finally {
    fs.rmSync(cwd, { recursive: true });
  }
});

test('print-gitignore ignores a planner.config.yaml and prints the block for .plans', () => {
  const cwd = temp();
  try {
    fs.mkdirSync(path.join(cwd, '.plans'));
    fs.writeFileSync(path.join(cwd, 'planner.config.yaml'), 'dataDir: docs/plans\n');
    const result = run(PRINT, cwd);
    assert.equal(result.status, 0, result.stderr);
    assert.ok(lf(result.stdout).startsWith(PLANS_BLOCK_START), result.stdout);
    assert.doesNotMatch(result.stdout, /docs\/plans/);
  } finally {
    fs.rmSync(cwd, { recursive: true });
  }
});

test('print-gitignore stops with a message when no data folder is found', () => {
  const cwd = temp();
  try {
    const result = run(PRINT, cwd);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /No data folder was found/);
    assert.equal(result.stdout, '');
  } finally {
    fs.rmSync(cwd, { recursive: true });
  }
});

for (const skill of ['jois-story-plan', 'jois-story-propose', 'jois-story-review']) {
  test(`${skill}/init-plans.mjs prints the block after the Created line and writes no .gitignore`, () => {
    const cwd = temp();
    try {
      const result = run(path.join(SKILLS, skill, 'init-plans.mjs'), cwd);
      assert.equal(result.status, 0, result.stderr);
      const out = lf(result.stdout);
      assert.match(out, /^Created .*\.plans\.\n/);
      assert.ok(out.indexOf('Created') < out.indexOf(PLANS_BLOCK_START), 'the block follows the Created line');
      assert.match(out, /^!\.plans\/\*\/slices\/\*\/tasks\.md$/m);
      assert.deepEqual(fs.readdirSync(cwd), ['.plans']);

      const again = run(path.join(SKILLS, skill, 'init-plans.mjs'), cwd);
      assert.match(again.stdout, /already exists; nothing changed/);
      assert.doesNotMatch(again.stdout, /^!/m);
    } finally {
      fs.rmSync(cwd, { recursive: true });
    }
  });
}

test('the block shows the packed and the older design copies of a mock slice, the .dc.html ones included, and keeps the slice file that is re-included', () => {
  // Runs under the OS temp folder, not .scratch/, because git ignores .scratch/ and the test asks git what is ignored.
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'print-gitignore-designs-'));
  try {
    const git = (...args) => spawnSync('git', args, { cwd, encoding: 'utf8' });
    assert.equal(git('init', '--quiet').status, 0);
    const slice = path.join(cwd, '.plans', 'mock-backlog', 'slices', 'mock-slice');
    fs.mkdirSync(path.join(slice, 'designs'), { recursive: true });
    fs.writeFileSync(path.join(slice, 'tasks.md'), 'x\n');
    const copies = ['mock-b.html', 'mock-pages/_runtime/support.js', 'mock-pages/a.dc.html', 'mock-pages/pack.json'];
    for (const name of copies) {
      const file = path.join(slice, 'designs', ...name.split('/'));
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, 'x\n');
    }
    const printed = run(PRINT, cwd);
    assert.equal(printed.status, 0, printed.stderr);
    fs.writeFileSync(path.join(cwd, '.gitignore'), printed.stdout);
    const status = git('status', '--porcelain', '--untracked-files=all');
    assert.equal(status.status, 0, status.stderr);
    const listed = status.stdout.split('\n').filter(Boolean).map((line) => line.slice(3)).filter((file) => file !== '.gitignore');
    assert.deepEqual(listed, [...copies.map((name) => `designs/${name}`), 'tasks.md'].map((file) => `.plans/mock-backlog/slices/mock-slice/${file}`));
    assert.match(printed.stdout, /^!\.plans\/\*\/slices\/\*\/designs\/$/m);
    assert.doesNotMatch(printed.stdout, /dc\.html/);
  } finally {
    fs.rmSync(cwd, { recursive: true });
  }
});

test('the block shows only ARCHIVED.md and source.json of an archived slice and leaves an open slice as it was', async () => {
  const { PLANS_FILES } = await import(pathToFileURL(path.join(SKILLS, 'jois-story-plan', 'lib', 'skill-support', 'plans-files.mjs')));
  // Under the OS temp folder for the same reason as above.
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'print-gitignore-archived-'));
  try {
    const git = (...args) => spawnSync('git', args, { cwd, encoding: 'utf8' });
    assert.equal(git('init', '--quiet').status, 0);
    const slices = path.join(cwd, '.plans', 'mock-backlog', 'slices');
    const write = (rel) => {
      const file = path.join(slices, ...rel.split('/'));
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, 'x\n');
    };
    // One file of every row of an open slice (a folder row gets a packed screen and an older copy), and a file with no row.
    const openRows = PLANS_FILES.map((row) => row.path).filter((p) => p.startsWith('slices/<slice>/'));
    for (const rowPath of openRows) {
      const rel = rowPath.slice('slices/'.length).replace(/<slice>/g, 'mock-slice');
      for (const file of rel.endsWith('/') ? [`${rel}mock-a.html`, `${rel}mock-pages/mock-b.dc.html`] : [rel]) write(file);
    }
    write('mock-slice/notes.md');
    for (const name of ['ARCHIVED.md', 'source.json', 'notes.md', 'tasks.md', 'designs/mock-a.html', 'designs/mock-pages/a.dc.html']) write(`archived/streaks/${name}`);
    const printed = run(PRINT, cwd);
    assert.equal(printed.status, 0, printed.stderr);
    const block = lf(printed.stdout);
    const listed = (gitignore) => {
      fs.writeFileSync(path.join(cwd, '.gitignore'), gitignore);
      const status = git('status', '--porcelain', '--untracked-files=all');
      assert.equal(status.status, 0, status.stderr);
      return status.stdout.split('\n').filter(Boolean).map((line) => line.slice(3))
        .filter((file) => file !== '.gitignore').map((file) => file.replace('.plans/mock-backlog/slices/', '')).sort();
    };
    const now = listed(block);
    assert.deepEqual(now.filter((file) => file.startsWith('archived/')), ['archived/streaks/ARCHIVED.md', 'archived/streaks/source.json']);
    const open = (files) => files.filter((file) => file.startsWith('mock-slice/'));
    assert.deepEqual(open(now), ['ARCHIVED.md', 'UC-mock-slice.md', 'designs/mock-a.html', 'designs/mock-pages/mock-b.dc.html', 'source.json', 'tasks.md']
      .map((file) => `mock-slice/${file}`).sort());
    // The earlier block is the printed one without the lines of the archived level.
    const earlier = block.split('\n').filter((line) => !line.includes('/slices/archived/')).join('\n');
    assert.notEqual(earlier, block);
    assert.deepEqual(open(now), open(listed(earlier)));
  } finally {
    fs.rmSync(cwd, { recursive: true });
  }
});
