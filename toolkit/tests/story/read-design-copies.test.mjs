import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { sampleTree, slicesPath } from './helpers/backlog-tree.mjs';
import { tempProject } from './helpers/temp-project.mjs';
import { planSkillCopy } from './helpers/plan-skill.mjs';

// read-diagrams --slice prints a copies section: one line per distinct Design stem, the absolute path of its copy in the slice's
// designs/ folder (<canvas>/<stem>.html or <canvas>/<stem>.dc.html, or either form directly in designs/) or `no copy`. It writes nothing.
const plan = planSkillCopy();
const { readDiagrams, formatDiagrams } = await plan.load('read-diagrams.mjs');

const LIST = 'streaks-list-default-desktop';
const BEST = 'streaks-best-error-desktop';
const sliceDir = (root) => path.join(slicesPath(root, 'sample'), 'streaks');

// A slice whose tasks.md has the given Design lines, one per task in order.
function designedSlice(designs) {
  const root = sampleTree({ withSlice: true, withDesign: true, into: tempProject().dataDir });
  const file = path.join(sliceDir(root), 'tasks.md');
  const lines = [...designs];
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').replace(/(  Satisfies: .*\n)/g, (m) => (lines.length ? `${m}  Design: ${lines.shift()}\n` : m));
  fs.writeFileSync(file, text);
  return root;
}
const readSlice = (root) => formatDiagrams(readDiagrams({ dataDir: root, name: 'sample', slice: 'streaks' }));
const listing = (dir) => fs.readdirSync(dir, { recursive: true }).sort();
const save = (root, name) => {
  const dir = path.join(sliceDir(root), 'designs');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name), '<html>mock copy</html>');
  return path.resolve(dir, name);
};

test('copies: a .dc.html copy and a .html copy are both found, each printed as its absolute path', () => {
  const root = designedSlice([`mock-pages#artboard-${LIST}`, `mock-pages#artboard-${BEST}`]);
  const first = save(root, `${LIST}.dc.html`);
  const second = save(root, `${BEST}.html`);
  const text = readSlice(root);
  assert.ok(text.includes(`copies:\n  ${LIST} -> ${first}\n  ${BEST} -> ${second}\n`), text);
  assert.ok(path.isAbsolute(first));
});

test('copies: a stem with no copy prints no copy, and the stem is printed once for several Design links', () => {
  const root = designedSlice([`mock-pages#artboard-${LIST}, mock-pages#artboard-${BEST}`, `mock-pages#artboard-${LIST}`]);
  const first = save(root, `${LIST}.dc.html`);
  const text = readSlice(root);
  assert.ok(text.includes(`copies:\n  ${LIST} -> ${first}\n  ${BEST} -> no copy\n`), text);
  assert.equal(text.match(new RegExp(`^  ${LIST} -> `, 'gm')).length, 1);
});

test('copies: a slice with no designs folder reports no copy for every stem', () => {
  const root = designedSlice([`mock-pages#artboard-${LIST}`, `mock-pages#artboard-${BEST}`]);
  assert.match(readSlice(root), new RegExp(`copies:\n  ${LIST} -> no copy\n  ${BEST} -> no copy\n`));
});

test('copies: a slice with no Design line gets no copies section', () => {
  const root = sampleTree({ withSlice: true, into: tempProject().dataDir });
  const text = readSlice(root);
  assert.doesNotMatch(text, /copies:/);
  assert.doesNotMatch(text, /no copy/);
});

test('copies: reading writes no file', () => {
  const root = designedSlice([`mock-pages#artboard-${LIST}`, `mock-pages#artboard-${BEST}`]);
  const before = listing(sliceDir(root));
  readSlice(root);
  assert.deepEqual(listing(sliceDir(root)), before);
  assert.equal(fs.existsSync(path.join(sliceDir(root), 'designs')), false);
});

// ---- the canvas's own folder of designs/ ----

const put = (root, name, text = '<html>mock copy</html>') => {
  const file = path.join(sliceDir(root), 'designs', name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return path.resolve(file);
};

test('copies: the copy of a link is the file of its stem in the folder of its canvas, ahead of one directly in designs/', () => {
  const root = designedSlice([`mock-pages#artboard-${LIST}`]);
  put(root, `${LIST}.dc.html`, 'older');
  const packed = put(root, `mock-pages/${LIST}.dc.html`);
  assert.ok(readSlice(root).includes(`copies:\n  ${LIST} -> ${packed}\n`), readSlice(root));
});

test('copies: a slice planned earlier, with no folder for the canvas, uses the file directly in designs/', () => {
  const root = designedSlice([`mock-pages#artboard-${LIST}`]);
  const older = put(root, `${LIST}.html`);
  assert.ok(readSlice(root).includes(`  ${LIST} -> ${older}\n`), readSlice(root));
});

test('copies: a shared file is no copy, and a canvas folder without the stem reports no copy', () => {
  const root = designedSlice([`mock-pages#artboard-${LIST}`]);
  put(root, 'mock-pages/_runtime/support.js');
  put(root, 'design-system.css');
  assert.ok(readSlice(root).includes(`  ${LIST} -> no copy\n`), readSlice(root));
});

test('copies: a screen packed from FigCraft is found by the path its record gives, ahead of one directly in designs/', () => {
  const root = designedSlice([`mock-pages#artboard-${LIST}`]);
  put(root, `${LIST}.dc.html`, 'older');
  const packed = put(root, `mock-pages/${LIST}.html`);
  put(root, `mock-pages/${LIST}.png`, 'mock picture');
  put(root, 'mock-pages/pack.json', JSON.stringify({ screens: [{ screen: LIST, path: `${LIST}.html`, result: 'complete' }], files: [`${LIST}.html`, `${LIST}.png`] }));
  assert.ok(readSlice(root).includes(`copies:\n  ${LIST} -> ${packed}\n`), readSlice(root));
});

test('copies: a FigCraft copy and an export copy of one stem on two canvases each come from their own folder', () => {
  const root = designedSlice([`mock-a#artboard-${LIST}`, `mock-b#artboard-${LIST}`]);
  const first = put(root, `mock-a/${LIST}.html`);
  const second = put(root, `mock-b/${LIST}.dc.html`);
  const text = readSlice(root);
  assert.ok(text.includes(`copies:\n  mock-a#artboard-${LIST} -> ${first}\n  mock-b#artboard-${LIST} -> ${second}\n`), text);
});

test('copies: with a record that cannot be read, <stem>.html is tried before <stem>.dc.html', () => {
  const root = designedSlice([`mock-pages#artboard-${LIST}`]);
  put(root, 'mock-pages/pack.json', '<<<<<<< mock');
  put(root, `mock-pages/${LIST}.dc.html`);
  const packed = put(root, `mock-pages/${LIST}.html`);
  assert.ok(readSlice(root).includes(`  ${LIST} -> ${packed}\n`), readSlice(root));
});

test('copies: two canvases with the same stem give one line each, named by canvas, from its own folder', () => {
  const root = designedSlice([`mock-a#artboard-${LIST}`, `mock-b#artboard-${LIST}, mock-b#artboard-${BEST}`]);
  const first = put(root, `mock-a/${LIST}.dc.html`);
  const second = put(root, `mock-b/${LIST}.dc.html`);
  const text = readSlice(root);
  assert.ok(text.includes(`copies:\n  mock-a#artboard-${LIST} -> ${first}\n  mock-b#artboard-${LIST} -> ${second}\n  ${BEST} -> no copy\n`), text);
});

test("copies: the screen's path in pack.json is used, and <stem>.dc.html when the record cannot be read and there is no <stem>.html", () => {
  const root = designedSlice([`mock-pages#artboard-${LIST}`]);
  const nested = put(root, `mock-pages/pages/Mock List.dc.html`);
  const record = (text) => put(root, 'mock-pages/pack.json', text);
  record(JSON.stringify({ screens: [{ screen: LIST, path: 'pages/Mock List.dc.html' }], files: [] }));
  assert.ok(readSlice(root).includes(`  ${LIST} -> ${nested}\n`), readSlice(root));
  record(JSON.stringify({ screens: [{ screen: LIST, path: '../../tasks.md' }], files: [] }));
  assert.ok(readSlice(root).includes(`  ${LIST} -> no copy\n`), 'a path that leaves the folder is not followed');
  record('<<<<<<< mock');
  const plain = put(root, `mock-pages/${LIST}.dc.html`);
  assert.ok(readSlice(root).includes(`  ${LIST} -> ${plain}\n`), readSlice(root));
});

test('copies: an old full link has the folder canvas-<n> of its place in the design index, and no line holds the link', () => {
  const url = 'https://claude.ai/artifact/mockhabits0001';
  const root = sampleTree({ withSlice: true, withDesign: 'old', into: tempProject().dataDir });
  const file = path.join(sliceDir(root), 'tasks.md');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').replace(/(  Satisfies: .*\n)/, `$1  Design: ${url}#artboard-${LIST}, mock-pages#artboard-${LIST}\n`));
  const old = put(root, `canvas-1/${LIST}.dc.html`);
  const named = put(root, `mock-pages/${LIST}.dc.html`);
  const text = readSlice(root);
  const copies = text.slice(text.indexOf('\ncopies:'), text.indexOf('\n--- '));
  assert.ok(copies.includes(`  canvas-1#artboard-${LIST} -> ${old}\n  mock-pages#artboard-${LIST} -> ${named}`), copies);
  assert.doesNotMatch(copies, /claude\.ai|mockhabits/);
});
