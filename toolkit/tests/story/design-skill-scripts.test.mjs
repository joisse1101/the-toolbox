import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// The repos live under os.tmpdir(): the project's .scratch/ is git-ignored, which would hide what the guard is tested for.
const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../skills/jois-design');
const WRITER = path.join(SKILL, 'write-design-pointer.mjs');
const ENSURE = path.join(SKILL, 'ensure-ignored.mjs');
const URL_A = 'https://claude.ai/artifact/mockabc123';
const FILE = 'mock-pages.figcraft';
const OTHER_FILE = 'mock-other.figcraft';
const CANVAS = { canvas: { name: 'app-pages', title: 'App Pages', file: FILE, pages: true } };
const SECOND = { canvas: { name: 'app-flows', title: 'App Flows', file: OTHER_FILE, designSystem: true } };
const STORED = { canvases: { 'app-pages': { title: 'App Pages', file: FILE } }, pages: 'app-pages' };

const made = [];
test.after(() => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
});

function repo({ git = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'design-skill-'));
  made.push(dir);
  if (git) spawnSync('git', ['init', '-q'], { cwd: dir });
  for (const file of [FILE, OTHER_FILE]) fs.writeFileSync(path.join(dir, file), 'mock');
  return dir;
}
const node = (cwd, script, args = [], input) => spawnSync(process.execPath, [script, ...args], { cwd, input, encoding: 'utf8' });
const write = (cwd, request, args = []) => node(cwd, WRITER, args, JSON.stringify(request));
const designs = (cwd) => path.join(cwd, 'designs.json');
const gitignore = (cwd) => path.join(cwd, '.gitignore');

test('ensure-ignored adds the line, then the write succeeds and is read back', () => {
  const cwd = repo();
  const ensured = node(cwd, ENSURE, ['designs.json']);
  assert.equal(ensured.status, 0);
  assert.match(ensured.stdout, /Added the line \/designs\.json/);
  assert.equal(fs.readFileSync(gitignore(cwd), 'utf8'), '/designs.json\n');
  assert.equal(spawnSync('git', ['check-ignore', 'designs.json'], { cwd }).status, 0);
  const written = write(cwd, CANVAS);
  assert.equal(written.status, 0, written.stderr);
  assert.match(written.stdout, /Read back/);
  assert.deepEqual(JSON.parse(fs.readFileSync(designs(cwd), 'utf8')), STORED);
});

test('ensure-ignored leaves an existing line alone and keeps other lines', () => {
  const cwd = repo();
  fs.writeFileSync(gitignore(cwd), 'node_modules\r\n/designs.json', 'utf8');
  const ensured = node(cwd, ENSURE, ['designs.json']);
  assert.equal(ensured.status, 0);
  assert.match(ensured.stdout, /already ignores/);
  assert.equal(fs.readFileSync(gitignore(cwd), 'utf8'), 'node_modules\r\n/designs.json');
});

test('ensure-ignored appends to a .gitignore without a final newline, in its line ending', () => {
  const cwd = repo();
  fs.writeFileSync(gitignore(cwd), 'node_modules\r\ndist', 'utf8');
  assert.equal(node(cwd, ENSURE, ['designs.json']).status, 0);
  assert.equal(fs.readFileSync(gitignore(cwd), 'utf8'), 'node_modules\r\ndist\r\n/designs.json\r\n');
});

test('a write with the line missing is refused, names the line and leaves the file unchanged', () => {
  const cwd = repo();
  const first = write(cwd, CANVAS);
  assert.equal(first.status, 1);
  assert.match(first.stderr, /\/designs\.json/);
  assert.equal(fs.existsSync(designs(cwd)), false);

  node(cwd, ENSURE, ['designs.json']);
  assert.equal(write(cwd, CANVAS).status, 0);
  const before = fs.readFileSync(designs(cwd), 'utf8');
  fs.writeFileSync(gitignore(cwd), '', 'utf8');
  const refused = write(cwd, SECOND);
  assert.equal(refused.status, 1);
  assert.equal(fs.readFileSync(designs(cwd), 'utf8'), before);
  assert.equal(write(cwd, SECOND, ['--check']).status, 1);
});

test('a tracked file stops both scripts, names git rm --cached and changes nothing', () => {
  const cwd = repo();
  fs.writeFileSync(designs(cwd), '{}\n', 'utf8');
  spawnSync('git', ['add', 'designs.json'], { cwd });
  const ensured = node(cwd, ENSURE, ['designs.json']);
  assert.equal(ensured.status, 3);
  assert.match(ensured.stderr, /git rm --cached designs\.json/);
  assert.equal(fs.existsSync(gitignore(cwd)), false);
  const refused = write(cwd, CANVAS);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /git rm --cached designs\.json/);
  assert.equal(fs.readFileSync(designs(cwd), 'utf8'), '{}\n');
});

test('the scope form is refused and nothing is written', () => {
  const cwd = repo();
  node(cwd, ENSURE, ['designs.json']);
  const refused = write(cwd, { scope: { type: 'epic', epic: 'Mock' }, canvas: 'app-pages' });
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /no designed scopes/);
  assert.equal(fs.existsSync(designs(cwd)), false);
});

test('a second canvas keeps the key order and the designSystem flag, and another file for a name is refused', () => {
  const cwd = repo();
  node(cwd, ENSURE, ['designs.json']);
  assert.equal(write(cwd, CANVAS).status, 0);
  assert.equal(write(cwd, SECOND).status, 0);
  const file = JSON.parse(fs.readFileSync(designs(cwd), 'utf8'));
  assert.deepEqual(Object.keys(file), ['canvases', 'pages']);
  assert.deepEqual(file.canvases['app-flows'], { title: 'App Flows', file: OTHER_FILE, designSystem: true });
  assert.equal(file.pages, 'app-pages');
  assert.match(write(cwd, CANVAS).stdout, /Unchanged/);
  const other = write(cwd, { canvas: { ...CANVAS.canvas, file: OTHER_FILE } });
  assert.equal(other.status, 1);
  assert.match(other.stderr, /already points at mock-pages\.figcraft/);
});

test('an old claude.ai canvas takes the file of the converted one', () => {
  const cwd = repo();
  node(cwd, ENSURE, ['designs.json']);
  fs.writeFileSync(designs(cwd), JSON.stringify({ canvases: { 'app-pages': { title: 'App Pages', url: URL_A } }, pages: 'app-pages' }));
  assert.equal(write(cwd, CANVAS).status, 0);
  assert.deepEqual(JSON.parse(fs.readFileSync(designs(cwd), 'utf8')), STORED);
});

test('a missing file is refused and nothing is written', () => {
  const cwd = repo();
  node(cwd, ENSURE, ['designs.json']);
  const refused = write(cwd, { canvas: { ...CANVAS.canvas, file: 'mock-none.figcraft' } });
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /there is no file mock-none\.figcraft/);
  assert.equal(fs.existsSync(designs(cwd)), false);
});

test('--check writes nothing', () => {
  const cwd = repo();
  node(cwd, ENSURE, ['designs.json']);
  const checked = write(cwd, CANVAS, ['--check']);
  assert.equal(checked.status, 0);
  assert.match(checked.stdout, /Check passed/);
  assert.equal(fs.existsSync(designs(cwd)), false);
});

test('outside a git repository the check is skipped and the write goes ahead', () => {
  const cwd = repo({ git: false });
  const ensured = node(cwd, ENSURE, ['designs.json']);
  assert.equal(ensured.status, 0);
  assert.match(ensured.stdout, /skipped/);
  assert.equal(fs.existsSync(gitignore(cwd)), false);
  assert.equal(write(cwd, CANVAS).status, 0);
  assert.equal(fs.existsSync(designs(cwd)), true);
});

test('a claude.ai link and the removed designSystem form are refused', () => {
  const cwd = repo();
  node(cwd, ENSURE, ['designs.json']);
  const linked = write(cwd, { canvas: { name: 'app-pages', title: 'App Pages', url: URL_A } });
  assert.equal(linked.status, 1);
  assert.match(linked.stderr, /jois-figcraft-convert/);
  const system = write(cwd, { designSystem: { title: 'Mock', url: URL_A } });
  assert.equal(system.status, 1);
  assert.match(system.stderr, /page `Design system`/);
  assert.equal(fs.existsSync(designs(cwd)), false);
});
