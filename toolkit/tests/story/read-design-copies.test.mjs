import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { sampleTree, slicesPath } from './helpers/backlog-tree.mjs';
import { tempProject } from './helpers/temp-project.mjs';
import { planSkillCopy } from './helpers/plan-skill.mjs';

// read-diagrams --slice prints a copies section: one line per distinct Design stem, the absolute path of its copy in the slice's
// designs/ folder (<stem>.dc.html or <stem>.html) or `no copy`. It writes nothing.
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
