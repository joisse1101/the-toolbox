import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sampleTree, backlogPath, putFile } from './helpers/backlog-tree.mjs';
import { tempProject } from './helpers/temp-project.mjs';
import { writeDesignPointer, checkDesignPointer } from '../../skills/jois-story-design/write-design-pointer.mjs';

const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../skills/jois-story-design/write-design-pointer.mjs');
const SCOPE = { type: 'feature', epic: 'Habit tracking', feature: 'Streaks' };
const URL_A = 'https://claude.ai/artifact/mockabc123';
const URL_B = 'https://claude.ai/code/artifact/mockdef456';
const CANVAS = { name: 'habits-pages', title: 'Habits Pages', url: URL_A };

function temp() {
  const { dataDir } = tempProject();
  sampleTree({ into: dataDir });
  return dataDir;
}
const designsPath = (root, backlog = 'sample') => path.join(backlogPath(root, backlog), 'designs.json');
const run = (root, entry, backlog = 'sample') => writeDesignPointer({ dataDir: root, name: backlog, input: JSON.stringify(entry) });
const check = (root, entry) => checkDesignPointer({ dataDir: root, name: 'sample', input: JSON.stringify(entry) });
const folderList = (root) => fs.readdirSync(backlogPath(root, 'sample')).sort();
const readDesigns = (root, backlog = 'sample') => JSON.parse(fs.readFileSync(designsPath(root, backlog), 'utf8'));
const expectedText = (value) => `${JSON.stringify(value, null, 2)}\n`;

test('--check writes nothing, in each of the three forms', () => {
  const root = temp();
  const before = folderList(root);
  const r = check(root, { canvas: CANVAS });
  assert.deepEqual([r.ok, r.changed, r.action], [true, false, 'add']);
  assert.equal(check(root, { designSystem: { title: 'The Log', url: URL_B } }).ok, true);
  assert.equal(check(root, { scope: SCOPE, canvas: 'habits-pages' }).ok, false);
  assert.deepEqual(folderList(root), before);
  assert.equal(fs.existsSync(designsPath(root)), false);
});

test('a design system is written, read back, replaced and left alone when the same', () => {
  const root = temp();
  const before = folderList(root);
  const system = { title: 'The Log', url: URL_B };
  const r = run(root, { designSystem: system });
  assert.deepEqual([r.ok, r.changed, r.action], [true, true, 'add']);
  assert.match(r.text, /Read back/);
  const text = fs.readFileSync(designsPath(root), 'utf8');
  assert.equal(text, expectedText({ designSystem: system, designs: [] }));
  assert.equal(text.includes('\r'), false);
  assert.deepEqual(folderList(root), [...before, 'designs.json'].sort());
  const again = run(root, { designSystem: system });
  assert.deepEqual([again.ok, again.changed, again.action], [true, false, 'unchanged']);
  const replaced = run(root, { designSystem: { title: 'The Log 2', url: URL_A } });
  assert.equal(replaced.changed, true);
  assert.deepEqual(readDesigns(root).designSystem, { title: 'The Log 2', url: URL_A });
});

test('a canvas name is added with pages, and the keys keep their order', () => {
  const root = temp();
  run(root, { designSystem: { title: 'The Log', url: URL_B } });
  const r = run(root, { canvas: { ...CANVAS, pages: true } });
  assert.deepEqual([r.ok, r.changed], [true, true]);
  const file = readDesigns(root);
  assert.deepEqual(Object.keys(file), ['designSystem', 'canvases', 'pages', 'designs']);
  assert.deepEqual(file.canvases, { 'habits-pages': { title: 'Habits Pages', url: URL_A } });
  assert.equal(file.pages, 'habits-pages');
  const second = run(root, { canvas: { name: 'habits-flows', title: 'Flows', url: URL_B } });
  assert.equal(second.changed, true);
  assert.deepEqual(Object.keys(readDesigns(root).canvases), ['habits-pages', 'habits-flows']);
  assert.equal(readDesigns(root).pages, 'habits-pages');
});

test('the same canvas twice is unchanged, a new title updates it, and another link for the name is refused', () => {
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
    const r = fn(root, { canvas: { ...CANVAS, url: URL_B } });
    assert.equal(r.ok, false);
    assert.match(r.errors[0], new RegExp(`${URL_A}.*${URL_B}`));
  }
  assert.deepEqual(fs.readFileSync(designsPath(root)), after);
});

test('a name taken by another backlog for a different link is refused; the same link is allowed', () => {
  const root = temp();
  putFile(root, 'other', 'backlog', 'Story ID,Epic\n');
  run(root, { canvas: CANVAS }, 'other');
  const refused = run(root, { canvas: { ...CANVAS, url: URL_B } });
  assert.equal(refused.ok, false);
  assert.match(refused.errors[0], /already used by the backlog other for https:\/\/claude\.ai\/artifact\/mockabc123/);
  assert.match(refused.errors[0], /unique in the data folder/);
  assert.equal(fs.existsSync(designsPath(root)), false);
  const allowed = run(root, { canvas: CANVAS });
  assert.deepEqual([allowed.ok, allowed.changed], [true, true]);
  assert.deepEqual(readDesigns(root).canvases, { 'habits-pages': { title: 'Habits Pages', url: URL_A } });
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

test('a second canvas for the same scope is refused, naming both, and the file is unchanged', () => {
  const root = temp();
  run(root, { canvas: CANVAS });
  run(root, { canvas: { name: 'habits-flows', title: 'Flows', url: URL_B } });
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

test('an old { scope, url } entry in the file is kept; the same canvas link counts as the same, another one is refused', () => {
  const root = temp();
  fs.writeFileSync(designsPath(root), expectedText({ designs: [{ scope: SCOPE, url: URL_A }] }));
  run(root, { canvas: CANVAS });
  const same = run(root, { scope: SCOPE, canvas: 'habits-pages' });
  assert.deepEqual([same.ok, same.changed, same.action], [true, false, 'unchanged']);
  run(root, { canvas: { name: 'habits-flows', title: 'Flows', url: URL_B } });
  const other = run(root, { scope: SCOPE, canvas: 'habits-flows' });
  assert.equal(other.ok, false);
  assert.match(other.errors[0], new RegExp(URL_A));
  const epic = { type: 'epic', epic: 'Focus timer' };
  run(root, { scope: epic, canvas: 'habits-flows' });
  assert.deepEqual(readDesigns(root).designs, [{ scope: SCOPE, url: URL_A }, { scope: epic, canvas: 'habits-flows' }]);
});

test('the old { scope, url } request is refused and names the canvas form', () => {
  const root = temp();
  const r = run(root, { scope: SCOPE, url: URL_A });
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /no longer accepted/);
  assert.match(r.errors[0], /"canvas": \{ "name", "title", "url" \}/);
  assert.equal(fs.existsSync(designsPath(root)), false);
});

test('a bad request is refused and writes nothing', () => {
  const root = temp();
  const cases = [
    [{ canvas: { ...CANVAS, url: 'https://example.com/artifact/abc' } }, /canvas\.url must be a claude\.ai artifact link/],
    [{ canvas: { ...CANVAS, url: `${URL_A}#frame` } }, /canvas\.url must be/],
    [{ canvas: { ...CANVAS, name: 'Habits Pages' } }, /canvas\.name must be lowercase words/],
    [{ canvas: { ...CANVAS, title: '' } }, /canvas\.title/],
    [{ canvas: { ...CANVAS, pages: 'yes' } }, /canvas\.pages must be true or false/],
    [{ canvas: { ...CANVAS, html: '<div/>' } }, /canvas\.html is not allowed/],
    [{ canvas: CANVAS, designSystem: { title: 'x', url: URL_A } }, /one request form per call/],
    [{ designSystem: { title: 'x', url: 'nope' } }, /designSystem\.url must be/],
    [{ designSystem: { title: 'x', url: URL_A, html: 'x' } }, /designSystem\.html is not allowed/],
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
  const clash = call(['sample'], { canvas: { ...CANVAS, url: URL_B } });
  assert.equal(clash.status, 1);
  assert.match(clash.stderr, /Nothing was written/);
  assert.equal(call([], {}).status, 2);
});
