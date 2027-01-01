import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sampleTree, backlogPath, putFile } from './helpers/backlog-tree.mjs';
import { tempProject } from './helpers/temp-project.mjs';
import { writeDesignPointer, checkDesignPointer } from '../../skills/jois-story-design/write-design-pointer.mjs';

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../skills/jois-story-design');
const SCRIPT = path.join(SKILL, 'write-design-pointer.mjs');
const ENSURE = path.join(SKILL, 'ensure-ignored.mjs');
const SCOPE = { type: 'feature', epic: 'Habit tracking', feature: 'Streaks' };
const URL_A = 'https://claude.ai/artifact/mockabc123';
const URL_B = 'https://claude.ai/code/artifact/mockdef456';
const FILE_A = 'designs/habits.figcraft';
const FILE_B = 'designs/flows.figcraft';
const CANVAS = { name: 'habits-pages', title: 'Habits Pages', file: FILE_A };

// A data folder whose project holds the two FigCraft files the tests record. The writer only asks that they exist.
function withFiles({ cwd, dataDir }) {
  fs.mkdirSync(path.join(cwd, 'designs'), { recursive: true });
  for (const file of [FILE_A, FILE_B]) fs.writeFileSync(path.join(cwd, file), 'mock');
  sampleTree({ into: dataDir });
  return dataDir;
}
const temp = () => withFiles(tempProject());
const designsPath = (root, backlog = 'sample') => path.join(backlogPath(root, backlog), 'designs.json');
const run = (root, entry, backlog = 'sample') => writeDesignPointer({ dataDir: root, name: backlog, input: JSON.stringify(entry) });
const check = (root, entry) => checkDesignPointer({ dataDir: root, name: 'sample', input: JSON.stringify(entry) });
const folderList = (root) => fs.readdirSync(backlogPath(root, 'sample')).sort();
const readDesigns = (root, backlog = 'sample') => JSON.parse(fs.readFileSync(designsPath(root, backlog), 'utf8'));
const expectedText = (value) => `${JSON.stringify(value, null, 2)}\n`;

const HELD = { title: 'Habits Pages', file: FILE_A };

test('--check writes nothing, in each form', () => {
  const root = temp();
  const before = folderList(root);
  const r = check(root, { canvas: CANVAS });
  assert.deepEqual([r.ok, r.changed, r.action], [true, false, 'add']);
  assert.equal(check(root, { scope: SCOPE, canvas: 'habits-pages' }).ok, false);
  assert.deepEqual(folderList(root), before);
  assert.equal(fs.existsSync(designsPath(root)), false);
});

test('a canvas is written, read back and left alone when the same, and designSystem is recorded only when given', () => {
  const root = temp();
  const before = folderList(root);
  const r = run(root, { canvas: CANVAS });
  assert.deepEqual([r.ok, r.changed, r.action], [true, true, 'add']);
  assert.match(r.text, /Read back/);
  const text = fs.readFileSync(designsPath(root), 'utf8');
  assert.equal(text, expectedText({ canvases: { 'habits-pages': HELD }, designs: [] }));
  assert.equal(text.includes('\r'), false);
  assert.deepEqual(folderList(root), [...before, 'designs.json'].sort());
  const again = run(root, { canvas: CANVAS });
  assert.deepEqual([again.ok, again.changed, again.action], [true, false, 'unchanged']);
  assert.equal(run(root, { canvas: { ...CANVAS, designSystem: true } }).changed, true);
  assert.deepEqual(readDesigns(root).canvases['habits-pages'], { ...HELD, designSystem: true });
  assert.equal(run(root, { canvas: CANVAS }).changed, false);
});

test('a full path inside the project is recorded from its root, and one outside as it is', () => {
  const root = temp();
  run(root, { canvas: { ...CANVAS, file: path.join(path.dirname(root), FILE_A) } });
  assert.equal(readDesigns(root).canvases['habits-pages'].file, FILE_A);
  const outside = path.join(path.dirname(tempProject().dataDir), 'mock-billing.figcraft');
  fs.writeFileSync(outside, 'mock');
  run(root, { canvas: { name: 'billing-pages', title: 'Billing', file: outside } });
  assert.equal(readDesigns(root).canvases['billing-pages'].file, outside);
});

test('a missing file is refused by check and write, and nothing is written', () => {
  const root = temp();
  for (const fn of [run, check]) {
    const r = fn(root, { canvas: { ...CANVAS, file: 'designs/mock-none.figcraft' } });
    assert.equal(r.ok, false);
    assert.match(r.errors[0], /there is no file designs\/mock-none\.figcraft/);
  }
  assert.equal(fs.existsSync(designsPath(root)), false);
});

test('a canvas name is added with pages, the keys keep their order and an old designSystem is kept', () => {
  const root = temp();
  const system = { title: 'The Log', url: URL_B };
  fs.writeFileSync(designsPath(root), expectedText({ designSystem: system, designs: [] }));
  const r = run(root, { canvas: { ...CANVAS, pages: true } });
  assert.deepEqual([r.ok, r.changed], [true, true]);
  const file = readDesigns(root);
  assert.deepEqual(Object.keys(file), ['designSystem', 'canvases', 'pages', 'designs']);
  assert.deepEqual(file.designSystem, system);
  assert.deepEqual(file.canvases, { 'habits-pages': HELD });
  assert.equal(file.pages, 'habits-pages');
  const second = run(root, { canvas: { name: 'habits-flows', title: 'Flows', file: FILE_B } });
  assert.equal(second.changed, true);
  assert.deepEqual(Object.keys(readDesigns(root).canvases), ['habits-pages', 'habits-flows']);
  assert.equal(readDesigns(root).pages, 'habits-pages');
});

test('the same canvas twice is unchanged, a new title updates it, and another file for the name is refused', () => {
  const root = temp();
  run(root, { canvas: CANVAS });
  const once = fs.readFileSync(designsPath(root));
  const same = run(root, { canvas: CANVAS });
  assert.deepEqual([same.ok, same.changed, same.action], [true, false, 'unchanged']);
  assert.deepEqual(fs.readFileSync(designsPath(root)), once);
  const retitled = run(root, { canvas: { ...CANVAS, title: 'Habits Pages v2' } });
  assert.equal(retitled.changed, true);
  assert.equal(readDesigns(root).canvases['habits-pages'].title, 'Habits Pages v2');
  const after = fs.readFileSync(designsPath(root));
  for (const fn of [run, check]) {
    const r = fn(root, { canvas: { ...CANVAS, file: FILE_B } });
    assert.equal(r.ok, false);
    assert.match(r.errors[0], new RegExp(`${FILE_A}.*${FILE_B}`));
  }
  assert.deepEqual(fs.readFileSync(designsPath(root)), after);
});

test('a name goes from an old claude.ai link to a file', () => {
  const root = temp();
  fs.writeFileSync(designsPath(root), expectedText({ canvases: { 'habits-pages': { title: 'Habits Pages', url: URL_A } }, designs: [] }));
  const r = run(root, { canvas: CANVAS });
  assert.deepEqual([r.ok, r.changed], [true, true]);
  assert.deepEqual(readDesigns(root).canvases['habits-pages'], HELD);
});

test('a name another backlog maps to a different file is refused, naming both; the same file is allowed', () => {
  const root = temp();
  putFile(root, 'other', 'backlog', 'Story ID,Epic\n');
  run(root, { canvas: CANVAS }, 'other');
  const refused = run(root, { canvas: { ...CANVAS, file: FILE_B } });
  assert.equal(refused.ok, false);
  assert.match(refused.errors[0], /already used by the backlog other for designs\/habits\.figcraft, so the backlog sample cannot use it for designs\/flows\.figcraft/);
  assert.match(refused.errors[0], /unique in the data folder/);
  assert.equal(fs.existsSync(designsPath(root)), false);
  const allowed = run(root, { canvas: CANVAS });
  assert.deepEqual([allowed.ok, allowed.changed], [true, true]);
  assert.deepEqual(readDesigns(root).canvases, { 'habits-pages': HELD });
});

test('a name another backlog still maps to a link is allowed only when this backlog held that link', () => {
  const root = temp();
  putFile(root, 'other', 'backlog', 'Story ID,Epic\n');
  const old = expectedText({ canvases: { 'habits-pages': { title: 'Habits Pages', url: URL_A } }, designs: [] });
  fs.writeFileSync(designsPath(root, 'other'), old);
  const refused = run(root, { canvas: CANVAS });
  assert.equal(refused.ok, false);
  assert.match(refused.errors[0], new RegExp(`backlog other for ${URL_A}`));
  fs.writeFileSync(designsPath(root), old);
  assert.equal(run(root, { canvas: CANVAS }).ok, true);
  const again = run(root, { canvas: CANVAS });
  assert.deepEqual([again.ok, again.action], [true, 'unchanged']);
});

test('a designed scope is recorded under a defined name, and a name nobody defined is refused', () => {
  const root = temp();
  const none = run(root, { scope: SCOPE, canvas: 'habits-pages' });
  assert.equal(none.ok, false);
  assert.match(none.errors[0], /canvas name habits-pages is not defined/);
  run(root, { canvas: CANVAS });
  const r = run(root, { scope: SCOPE, canvas: 'habits-pages' });
  assert.deepEqual([r.ok, r.changed, r.action], [true, true, 'add']);
  assert.deepEqual(readDesigns(root).designs, [{ scope: SCOPE, canvas: 'habits-pages' }]);
  assert.deepEqual(Object.keys(readDesigns(root)), ['canvases', 'designs']);
  const again = run(root, { scope: SCOPE, canvas: 'habits-pages' });
  assert.deepEqual([again.ok, again.changed, again.action], [true, false, 'unchanged']);
  assert.match(again.text, /Unchanged/);
  const epic = { type: 'epic', epic: 'Focus timer' };
  assert.equal(run(root, { scope: epic, canvas: 'habits-pages' }).changed, true);
  assert.equal(readDesigns(root).designs.length, 2);
});

test('a scope that names a claude.ai canvas is refused and names the converter', () => {
  const root = temp();
  fs.writeFileSync(designsPath(root), expectedText({ canvases: { 'habits-pages': { title: 'Habits Pages', url: URL_A } }, designs: [] }));
  const r = run(root, { scope: SCOPE, canvas: 'habits-pages' });
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /jois-figcraft-convert/);
});

test('a second canvas for the same scope is refused, naming both, and the file is unchanged', () => {
  const root = temp();
  run(root, { canvas: CANVAS });
  run(root, { canvas: { name: 'habits-flows', title: 'Flows', file: FILE_B } });
  run(root, { scope: SCOPE, canvas: 'habits-pages' });
  const once = fs.readFileSync(designsPath(root));
  for (const fn of [run, check]) {
    const r = fn(root, { scope: SCOPE, canvas: 'habits-flows' });
    assert.equal(r.ok, false);
    assert.match(r.errors[0], /habits-pages/);
    assert.match(r.errors[0], /habits-flows/);
  }
  assert.deepEqual(fs.readFileSync(designsPath(root)), once);
});

test('an old { scope, url } entry is replaced by a canvas that has a file, and other entries are kept', () => {
  const root = temp();
  const epic = { type: 'epic', epic: 'Focus timer' };
  fs.writeFileSync(designsPath(root), expectedText({ designs: [{ scope: SCOPE, url: URL_A }, { scope: epic, url: URL_B }] }));
  run(root, { canvas: CANVAS });
  const r = run(root, { scope: SCOPE, canvas: 'habits-pages' });
  assert.deepEqual([r.ok, r.changed], [true, true]);
  assert.deepEqual(readDesigns(root).designs, [{ scope: SCOPE, canvas: 'habits-pages' }, { scope: epic, url: URL_B }]);
});

test('the old { scope, url } request is refused and names the canvas form', () => {
  const root = temp();
  const r = run(root, { scope: SCOPE, url: URL_A });
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /no longer accepted/);
  assert.match(r.errors[0], /"canvas": \{ "name", "title", "file" \}/);
  assert.equal(fs.existsSync(designsPath(root)), false);
});

test('a bad request is refused and writes nothing', () => {
  const root = temp();
  const cases = [
    [{ canvas: { name: 'habits-pages', title: 'T', url: URL_A } }, /jois-figcraft-convert/],
    [{ canvas: { ...CANVAS, file: 'designs/habits.html' } }, /ending in \.figcraft/],
    [{ canvas: { ...CANVAS, name: 'Habits Pages' } }, /canvas\.name must be lowercase words/],
    [{ canvas: { ...CANVAS, title: '' } }, /canvas\.title/],
    [{ canvas: { ...CANVAS, pages: 'yes' } }, /canvas\.pages must be true or false/],
    [{ canvas: { ...CANVAS, designSystem: 'yes' } }, /canvas\.designSystem must be true or false/],
    [{ canvas: { ...CANVAS, html: '<div/>' } }, /canvas\.html is not allowed/],
    [{ canvas: CANVAS, html: 'x' }, /one request form per call/],
    [{ designSystem: { title: 'x', url: URL_A } }, /page `Design system` of the FigCraft file/],
    [{ scope: SCOPE, canvas: URL_A }, /canvas must be a canvas name/],
    [{ scope: { type: 'sprint', epic: 'x' }, canvas: 'habits-pages' }, /scope\.type/],
    [{ scope: { type: 'feature', epic: 'Habit tracking' }, canvas: 'habits-pages' }, /scope\.feature/],
    [{ scope: { ...SCOPE, extra: 'x' }, canvas: 'habits-pages' }, /scope\.extra/],
    [{ scope: SCOPE, canvas: 'habits-pages', html: '<div/>' }, /html is not allowed/],
    [{ url: URL_A }, /Send one JSON object/],
  ];
  for (const [entry, pattern] of cases) {
    const r = run(root, entry);
    assert.equal(r.ok, false, JSON.stringify(entry));
    assert.match(r.errors.join('\n'), pattern);
  }
  assert.equal(fs.existsSync(designsPath(root)), false);
});

test('a missing backlog is refused', () => {
  const root = temp();
  const r = writeDesignPointer({ dataDir: root, name: 'nope', input: JSON.stringify({ canvas: CANVAS }) });
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /There is no backlog nope/);
  assert.deepEqual(fs.readdirSync(root).sort(), ['sample']);
});

test('the command line writes, repeats and refuses with the exit codes', () => {
  const root = temp();
  const call = (args, entry) => spawnSync(process.execPath, [SCRIPT, ...args], { input: JSON.stringify(entry), cwd: path.dirname(root), encoding: 'utf8' });
  const checked = call(['sample', '--check'], { canvas: CANVAS });
  assert.equal(checked.status, 0);
  assert.equal(fs.existsSync(designsPath(root)), false);
  assert.equal(call(['sample'], { canvas: CANVAS }).status, 0);
  const again = call(['sample'], { canvas: CANVAS });
  assert.equal(again.status, 0);
  assert.match(again.stdout, /Unchanged/);
  const clash = call(['sample'], { canvas: { ...CANVAS, file: FILE_B } });
  assert.equal(clash.status, 1);
  assert.match(clash.stderr, /Nothing was written/);
  assert.equal(call([], {}).status, 2);
});

// The git guard: the throwaway repos live in the temp folder, never under .scratch/ (git ignores that folder).
const LINE = '/.plans/sample/designs.json';
const REL = '.plans/sample/designs.json';
const git = (cwd, ...args) => spawnSync('git', args, { cwd, encoding: 'utf8' });
const ensure = (cwd) => spawnSync(process.execPath, [ENSURE, REL], { cwd, encoding: 'utf8' });

function tempRepo() {
  const { cwd, dataDir } = tempProject();
  withFiles({ cwd, dataDir });
  assert.equal(git(cwd, 'init', '-q').status, 0);
  return { cwd, dataDir };
}

test('a file git does not ignore is refused by check and write, and nothing is written', () => {
  const { dataDir } = tempRepo();
  for (const fn of [run, check]) {
    const r = fn(dataDir, { canvas: CANVAS });
    assert.equal(r.ok, false);
    assert.match(r.errors[0], /git does not ignore .*designs\.json/);
    assert.match(r.errors[0], /ensure-ignored\.mjs/);
  }
  assert.equal(fs.existsSync(designsPath(dataDir)), false);
});

test('a designs.json that git ignores through the exact line is written', () => {
  const { cwd, dataDir } = tempRepo();
  const added = ensure(cwd);
  assert.equal(added.status, 0);
  assert.match(added.stdout, /Added the line \/\.plans\/sample\/designs\.json to \.gitignore/);
  assert.equal(fs.readFileSync(path.join(cwd, '.gitignore'), 'utf8'), `${LINE}\n`);
  const r = run(dataDir, { canvas: CANVAS });
  assert.deepEqual([r.ok, r.changed], [true, true]);
  assert.equal(readDesigns(dataDir).canvases['habits-pages'].file, FILE_A);
  assert.equal(git(cwd, 'status', '--porcelain', '--', REL).stdout, '');
});

test('a second ensure-ignored run adds nothing', () => {
  const { cwd } = tempRepo();
  ensure(cwd);
  const again = ensure(cwd);
  assert.equal(again.status, 0);
  assert.match(again.stdout, /already ignores/);
  assert.equal(fs.readFileSync(path.join(cwd, '.gitignore'), 'utf8'), `${LINE}\n`);
});

test('ensure-ignored keeps the CRLF line ending of the .gitignore', () => {
  const { cwd } = tempRepo();
  fs.writeFileSync(path.join(cwd, '.gitignore'), 'node_modules\r\n');
  assert.equal(ensure(cwd).status, 0);
  assert.equal(fs.readFileSync(path.join(cwd, '.gitignore'), 'utf8'), `node_modules\r\n${LINE}\r\n`);
});

test('a tracked designs.json is refused, left unchanged, and ensure-ignored exits 3 without editing .gitignore', () => {
  const { cwd, dataDir } = tempRepo();
  fs.writeFileSync(designsPath(dataDir), expectedText({ designs: [] }));
  assert.equal(git(cwd, 'add', '-f', REL).status, 0);
  const before = fs.readFileSync(designsPath(dataDir));
  for (const fn of [run, check]) {
    const r = fn(dataDir, { canvas: CANVAS });
    assert.equal(r.ok, false);
    assert.match(r.errors[0], /git tracks .*designs\.json/);
    assert.match(r.errors[0], /git rm --cached .*designs\.json/);
  }
  assert.deepEqual(fs.readFileSync(designsPath(dataDir)), before);
  const e = ensure(cwd);
  assert.equal(e.status, 3);
  assert.match(e.stderr, /git rm --cached designs\.json/);
  assert.equal(fs.existsSync(path.join(cwd, '.gitignore')), false);
});

test('the command line refuses an unignored file with exit 1 and writes it after ensure-ignored', () => {
  const { cwd, dataDir } = tempRepo();
  const call = () => spawnSync(process.execPath, [SCRIPT, 'sample'], { input: JSON.stringify({ canvas: CANVAS }), cwd, encoding: 'utf8' });
  const refused = call();
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /Nothing was written/);
  assert.equal(fs.existsSync(designsPath(dataDir)), false);
  assert.equal(ensure(cwd).status, 0);
  assert.equal(call().status, 0);
});

test('outside a git repository ensure-ignored skips the check and exits 0', () => {
  const { cwd } = tempProject();
  fs.mkdirSync(path.join(cwd, '.plans', 'sample'));
  const e = ensure(cwd);
  assert.equal(e.status, 0);
  assert.match(e.stdout, /not inside a git repository/);
});
