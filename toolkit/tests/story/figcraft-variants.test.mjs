// The variants of made-up components, built through the installed FigCraft without a browser: what is nested stays nested wherever
// the screen had it, a variant no instance shows goes, and the sets are tidy. The part with FigCraft is skipped without it.

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { detailProblems } from '../../skills/jois-figcraft-convert/convert/check-details.mjs';
import { readDocument, runScript } from '../../skills/jois-figcraft-convert/convert/figcraft-run.mjs';
import { placeLinked } from '../../skills/jois-figcraft-convert/convert/linked.mjs';
import { buildScreen } from '../../skills/jois-figcraft-convert/convert/build.mjs';
import { variantsUsed } from '../../skills/jois-figcraft-convert/convert/link-report.mjs';
import { follow, move } from '../../skills/jois-figcraft-convert/convert/look.mjs';
import { inRows, tidySystem, unusedVariants } from '../../skills/jois-figcraft-convert/convert/tidy.mjs';
import { newCatalog, resolveUses } from '../../skills/jois-figcraft-convert/convert/variants.mjs';
import { tools, workFolder } from './helpers/figcraft.mjs';

const { cli, skip } = tools();
const style = { family: 'Inter', size: 14, weight: 400, italic: false, lineHeight: 20, letterSpacing: 0, color: '#111111ff' };
const text = (words, x, y) => ({ kind: 'text', name: 'text', x, y, w: 60, h: 20, style, align: 'left', symbol: true, limit: x + 60, lines: [{ text: words, x, w: 60 }] });
const box = (name, x, y, w, h, fill, kids) => ({ kind: 'box', name, x, y, w, h, paint: { fill }, kids });
const use = (component, node) => ({ ...node, name: component, mount: { component, settings: {} } });
// A row holds a chip, which is one text, and a label. It stands away from 0, 0, as on a screen.
const row = (fill, y, words) => use('MockRow', box('row', 300, y, 200, 28, fill, [use('MockChip', text('new', 308, y + 4)), text(words, 400, y + 4)]));

test('a tree moves to 0, 0 with its lines and limits', () => {
  const tree = box('row', 300, 200, 200, 28, '#ffffffff', [text('alice', 308, 204)]);
  move(tree, tree.x, tree.y);
  assert.deepEqual([tree.x, tree.y, tree.kids[0].x, tree.kids[0].limit, tree.kids[0].lines[0].x], [0, 0, 8, 68, 8]);
});

test('a use that its component holds as plain layers is plain in the instance too', () => {
  const screen = box('row', 0, 0, 200, 28, '#ffffffff', [use('MockChip', text('new', 8, 4))]);
  screen.kids[0].use = { id: '1' };
  follow(box('row', 0, 0, 200, 28, '#ffffffff', [text('new', 8, 4)]), screen);
  assert.equal(screen.kids[0].use, undefined);
  assert.equal(screen.kids[0].mount.reason, 'the component holds it as plain layers');
});

test('only an added variant without an instance goes, and one used only by a variant that goes', () => {
  const catalog = { components: { MockRow: { variants: [{ id: 'kept' }, { id: 'row', added: true }] }, MockChip: { variants: [{ id: 'chip', added: true }, { id: 'used', added: true }] } } };
  const nodes = { kept: { id: 'kept' }, row: { id: 'row' }, chip: { id: 'chip' }, used: { id: 'used' }, a: { id: 'a', parent: 'row', kind: { type: 'instance', component: 'chip' } }, b: { id: 'b', kind: { type: 'instance', component: 'used' } } };
  assert.deepEqual(unusedVariants(catalog, nodes).sort(), ['chip', 'row']);
});

test('the variants of a set lie in rows without overlap', () => {
  const boxes = [900, 800, 300, 2000, 10].map((width, id) => ({ id, width, height: 40 + id }));
  const { places, width, height } = inRows(boxes);
  const placed = places.map((place, i) => ({ ...boxes[i], ...place }));
  for (const [i, a] of placed.entries()) {
    assert.ok(a.x + a.width <= width && a.y + a.height <= height);
    for (const b of placed.slice(i + 1)) assert.ok(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
  }
});

test('a long line may lack 8 px of its length and no more', () => {
  const records = [{ id: 'f', node: { kind: 'box', name: 'mock', x: 0, y: 0, drawn: { lines: [{ h: true, at: 10, from: 0, to: 400, w: 1, style: 'solid' }] } } }];
  const drawn = (length) => ({ nodes: { f: { type: 'frame', width: 400, height: 40, children: ['l'] }, l: { type: 'rectangle', width: length, height: 1, fills: [{}], transform: [1, 0, 0, 1, 0, 9.5] } } });
  assert.deepEqual(detailProblems(records, drawn(392), 'f'), []);
  assert.equal(detailProblems(records, drawn(390), 'f').length, 1);
});

test('variants from a screen keep their nested instances and the page stays tidy', { skip, timeout: 300000 }, async (t) => {
  const { root } = workFolder(t);
  const file = path.join(root, 'system.figcraft');
  const read = path.join(root, 'read.json');
  const layers = async (from) => {
    await runScript({ cli, work: root, commands: [{ command: 'page.list', params: {} }], input: from, output: read });
    return readDocument(read).nodes;
  };
  await runScript({ cli, work: root, commands: [{ command: 'page.list', params: {} }], output: file });
  const table = { collection: 'mock', modes: ['Light'], colours: {}, numbers: {}, effects: {}, texts: {} };
  const catalog = newCatalog();
  const rows = [row('#ffffffff', 100, 'alice'), row('#eeeeeeff', 140, 'bob')];
  await resolveUses(rows, { cli, work: root, catalog, table, file, pageId: 1 });
  const [shown] = rows;
  assert.ok(shown.use && shown.kids[0].use, JSON.stringify(rows.map((r) => r.mount.reason)));

  // Only the first row is on a screen.
  const screen = { name: 'mock', x: 2000, y: 0, width: 600, height: 300 };
  const out = path.join(root, 'screen.figcraft');
  const item = { page: 1, root: { kids: [shown] }, build: (fixed) => buildScreen(screen, { fill: '#ffffffff', nodes: [shown] }, () => 60, fixed) };
  const { builds } = await placeLinked({ cli, work: root, items: [item], input: file, output: out });
  assert.ok(builds[0].inserts[0].record.node.use, shown.mount.reason);

  // As if a second screen shared the look of that row, without which a component that holds others is not kept.
  const { removed } = await tidySystem({ cli, work: root, catalog, pageId: 1, file: out, used: { [shown.use.id]: ['MockRow', 2] } });
  const nodes = await layers(out);
  assert.equal(removed, 1);
  assert.deepEqual(unusedVariants(catalog, nodes), []);
  const [kept] = catalog.components.MockRow.variants;
  assert.ok(nodes[kept.id] && !nodes[catalog.components.MockRow.variants[1].id]);
  assert.equal(nodes[nodes[kept.id].children[0]].kind?.component, catalog.components.MockChip.variants[0].id);
  const set = nodes[catalog.components.MockRow.id];
  assert.equal(set.name, 'MockRow');
  const boxes = [set, nodes[catalog.components.MockChip.id]].map((n) => ({ from: n.transform?.[5] ?? 0, to: (n.transform?.[5] ?? 0) + n.height }));
  boxes.sort((a, b) => a.from - b.from);
  assert.ok(boxes[0].to <= boxes[1].from);
});

test('the one use of a component that holds others ends as plain layers, with the inner one still an instance', { skip, timeout: 300000 }, async (t) => {
  const { root } = workFolder(t);
  const file = path.join(root, 'system.figcraft');
  const read = path.join(root, 'read.json');
  await runScript({ cli, work: root, commands: [{ command: 'page.list', params: {} }], output: file });
  const table = { collection: 'mock', modes: ['Light'], colours: {}, numbers: {}, effects: {}, texts: {} };
  const catalog = newCatalog();
  const rows = [row('#ffffffff', 100, 'alice')];
  await resolveUses(rows, { cli, work: root, catalog, table, file, pageId: 1 });
  const screen = { name: 'mock', x: 2000, y: 0, width: 600, height: 300 };
  const out = path.join(root, 'screen.figcraft');
  const item = { page: 1, root: { kids: rows }, build: (fixed) => buildScreen(screen, { fill: '#ffffffff', nodes: rows }, () => 60, fixed) };
  const { builds } = await placeLinked({ cli, work: root, items: [item], input: file, output: out });
  const [chip] = catalog.components.MockChip.variants;
  const [held] = catalog.components.MockRow.variants;

  const { removed, detached } = await tidySystem({ cli, work: root, catalog, pageId: 1, file: out, used: variantsUsed(rows) });
  assert.deepEqual([removed, detached], [1, [held.id]]);
  await runScript({ cli, work: root, commands: [{ command: 'page.list', params: {} }], input: out, output: read });
  const nodes = readDocument(read).nodes;
  // The layer keeps its id, so that a link to or from it holds.
  const plain = nodes[builds[0].inserts[0].record.id];
  assert.equal(plain.kind?.component, undefined);
  assert.equal(plain.name, 'MockRow');
  assert.equal(nodes[plain.children[0]].kind?.component, chip.id);
});

test('a further round builds only the screens that had to change, each of which the file then holds once, in order', { skip, timeout: 300000 }, async (t) => {
  const { root } = workFolder(t);
  const file = path.join(root, 'system.figcraft');
  const read = path.join(root, 'read.json');
  await runScript({ cli, work: root, commands: [{ command: 'page.list', params: {} }], output: file });
  const table = { collection: 'mock', modes: ['Light'], colours: {}, numbers: {}, effects: {}, texts: {} };
  const chips = ['new', 'old'].map((words, i) => use('MockChip', text(words, 308, 104 + 40 * i)));
  await resolveUses(chips, { cli, work: root, catalog: newCatalog(), table, file, pageId: 1 });
  // The second screen shows its chip wider than the main component is, so a further round gives the instance that size.
  Object.assign(chips[1], { w: 90 });
  chips[1].use.size = undefined;

  const built = [0, 0];
  const items = chips.slice().reverse().map((chip, i) => ({
    page: 1,
    root: { kids: [chip] },
    build: (fixed) => {
      built[i] += 1;
      return buildScreen({ name: `mock-${i}`, x: 1000 * (i + 1), y: 0, width: 600, height: 300 }, { fill: '#ffffffff', nodes: [chip] }, () => 60, fixed);
    },
  }));
  const out = path.join(root, 'screens.figcraft');
  const { builds, doc, reorder } = await placeLinked({ cli, work: root, items, input: file, output: out });
  await runScript({ cli, work: root, commands: reorder, input: out, output: out });

  assert.ok(built[0] > 1 && built[1] === 1, JSON.stringify(built));
  await runScript({ cli, work: root, commands: [{ command: 'page.list', params: {} }], input: out, output: read });
  const nodes = readDocument(read).nodes;
  const screens = nodes[1].children.filter((id) => nodes[id].name.startsWith('mock-'));
  assert.deepEqual(screens, builds.map((build) => build.record.id));
  assert.ok(builds.every((build) => doc.nodes[build.record.id]));
});
