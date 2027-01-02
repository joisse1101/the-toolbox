// Which uses give way when their instances shift a screen, the borders inside an instance, and the uses that end as plain layers
// because no second use shares their variant. All content is made up.

import test from 'node:test';
import assert from 'node:assert/strict';
import { judge } from '../../skills/jois-figcraft-convert/convert/compare.mjs';
import { givingWay } from '../../skills/jois-figcraft-convert/convert/give-way.mjs';
import { fault, pair } from '../../skills/jois-figcraft-convert/convert/linked.mjs';
import { variantsUsed } from '../../skills/jois-figcraft-convert/convert/link-report.mjs';
import { detachable, lonelyVariants } from '../../skills/jois-figcraft-convert/convert/tidy.mjs';
import { holdsComponents } from '../../skills/jois-figcraft-convert/convert/variants.mjs';

const layer = (x, y, width, height) => ({ type: 'frame', parent: 'f', width, height, transform: [1, 0, 0, 1, x, y] });

// An instance of 100 x 20 at y, whose use holds `inner` uses of its own.
const instance = (id, y, inner = 0) => {
  const node = { kind: 'box', x: 0, y, w: 100, h: 20 };
  const source = { ...node, use: {}, kids: Array.from({ length: inner }, () => ({ use: {} })) };
  return { id, node, source, children: [] };
};

const docOf = (boxes) => ({ nodes: { f: { type: 'frame', width: 400, height: 400 }, ...boxes } });

test('only the instance of another size gives way, and the others stay', () => {
  const instances = [instance('a', 0), instance('b', 30), instance('c', 60)];
  const doc = docOf({ a: layer(0, 0, 100, 20), b: layer(0, 30, 100, 26), c: layer(0, 66, 100, 20) });
  const shifted = [{ node: instances[2].node, id: 'c' }];
  assert.deepEqual(givingWay(instances, shifted, doc, 'f'), [instances[1]]);
});

test('a use that holds others gives way before the ones inside it', () => {
  const instances = [instance('a', 0), instance('b', 30, 2)];
  const doc = docOf({ a: layer(0, 0, 100, 25), b: layer(0, 30, 100, 24) });
  assert.deepEqual(givingWay(instances, [{ node: instances[1].node }], doc, 'f'), [instances[1]]);
});

test('an instance that stands right and holds a shifted layer gives way', () => {
  const instances = [instance('a', 0), instance('b', 30)];
  const inside = { id: 't', node: { kind: 'text', x: 5, y: 32 }, children: [] };
  instances[1].children = [inside];
  const doc = docOf({ a: layer(0, 0, 100, 20), b: layer(0, 30, 100, 20) });
  assert.deepEqual(givingWay(instances, [inside], doc, 'f'), [instances[1]]);
});

test('a border inside a layer is measured, and only one in its place counts as measured', () => {
  const border = { widths: [0, 0, 1, 0], colors: ['#000000ff', '#000000ff', '#000000ff', '#000000ff'], collapsed: true };
  const node = { kind: 'box', name: 'mock', x: 10, y: 10, w: 100, h: 20, paint: { border } };
  const records = [{ id: 'i', node, sideIds: ['s'] }];
  const seen = { differences: [{ kind: 'position', id: 's', name: 'border', offset: { x: 12, y: 1 } }] };
  // The line lies on the lower edge: from 9.5 to 110.5, 29.5 down.
  const at = (y) => docOf({ i: layer(10, 10, 100, 20), s: { ...layer(-0.5, y, 101, 1), parent: 'i' } });
  assert.equal(judge({ records, doc: at(19.5), frameId: 'f', picture: seen }).result, 'good');
  const wrong = judge({ records, doc: at(3.5), frameId: 'f', picture: seen });
  assert.ok(wrong.reasons.includes('border of box "mock" is 16 px out of place'), wrong.reasons.join('; '));
  assert.ok(wrong.reasons.includes('"border" looks moved by 12, 1 px'), wrong.reasons.join('; '));
});

test('an added variant that holds components stays only when two uses share it', () => {
  const added = (id, holds) => ({ id, added: true, holds });
  const catalog = { components: { MockTable: { variants: [{ id: 'shown' }, added('one', true), added('two', true)] }, MockChip: { variants: [added('leaf', false)] } } };
  const screen = variantsUsed([{ use: { id: 'two', component: 'MockTable' } }, { kids: [{ use: { id: 'two', component: 'MockTable' } }] }, { use: { id: 'one', component: 'MockTable' } }]);
  assert.deepEqual(screen, { two: ['MockTable', 2], one: ['MockTable', 1] });
  assert.deepEqual(lonelyVariants(catalog, screen), ['one']);
});

test('what a component holds is told by what drew its layers, whatever it is called', () => {
  assert.equal(holdsComponents({ name: 'Table', kids: [{ name: 'Button', kids: [] }] }), false);
  assert.equal(holdsComponents({ kids: [{ kids: [{ mount: { component: 'MockChip' } }] }] }), true);
});

test('the border of a component frame itself is one of its lines, so a line beside it is not drawn double', () => {
  const line = (at, w) => ({ h: true, at, from: 0, to: 100, w, style: 'solid' });
  const frame = { kind: 'box', name: 'mock-bar', x: 0, y: 0, drawn: { lines: [line(19.5, 1)] } };
  const link = { kind: 'box', name: 'mock-link', x: 0, y: 0, drawn: { lines: [line(17.5, 3)] } };
  const rule = (y, height) => ({ type: 'rectangle', parent: 'f', width: 100, height, fills: [{}], transform: [1, 0, 0, 1, 0, y] });
  const doc = { drawn: true, ...docOf({ a: rule(16, 3), b: rule(19, 1) }) };
  doc.nodes.f.children = ['a', 'b'];
  const seen = { records: [{ id: 'a', node: link }], doc, frameId: 'f', picture: { differences: [] } };
  assert.ok(judge(seen).reasons.some((r) => r.endsWith('is drawn double')));
  assert.ok(!judge({ ...seen, frame }).reasons.some((r) => r.endsWith('is drawn double')));
});

test('a layer inside a drawing is measured only where the browser drew a shape', () => {
  const node = { kind: 'svg', name: 'mock', x: 10, y: 10, w: 20, h: 20, texts: [], parts: [{ x: 4, y: 3, w: 12, h: 13 }, { x: 4, y: 12, w: 12, h: 2 }] };
  const inside = (y) => ({ type: 'vector', parent: 'g', width: 12, height: 2, transform: [1, 0, 0, 1, 4, y] });
  const at = (y) => docOf({ d: { ...layer(10, 10, 20, 20), children: ['g'] }, g: { ...layer(4, 3, 12, 13), type: 'group', parent: 'd', children: ['v'] }, v: inside(y) });
  const seen = (y) => judge({ records: [{ id: 'd', node }], doc: at(y), frameId: 'f', picture: { differences: [{ kind: 'position', id: 'v', name: 'Vector', offset: { x: 0, y: -8 } }] } });
  assert.equal(seen(12).result, 'good');
  assert.equal(seen(8).result, 'poor');
});

test('the border layers of a box inside an instance are found by the places of its children', () => {
  const paint = { border: { widths: [0, 0, 1, 0], colors: Array(4).fill('#000000ff'), collapsed: true } };
  const node = { kind: 'box', name: 'mock', x: 0, y: 0, w: 100, h: 20, paint, kids: [] };
  assert.deepEqual(pair(node, 'i', { nodes: { i: { children: ['s'] } } }).sideIds, ['s']);
});

test('a lonely instance on a screen becomes plain layers, and one inside a main component stays', () => {
  const nodes = {
    p: { id: 'p', type: 'page' },
    screen: { id: 'screen', type: 'frame', parent: 'p' },
    main: { id: 'main', type: 'component', parent: 'p' },
    shown: { id: 'shown', parent: 'screen', kind: { type: 'instance', component: 'one' } },
    held: { id: 'held', parent: 'main', kind: { type: 'instance', component: 'one' } },
  };
  assert.deepEqual([...detachable(nodes, new Set(['one']))], [['p', ['shown']]]);
});

test('a line that a box of the original paints beside an expected line is not drawn double, and one it does not paint is', () => {
  // A button's left edge, and beside it, two pixels off, the edge of a check box mark, which the browser draws by itself.
  const button = { kind: 'box', name: 'mock-button', x: 16, y: 145, drawn: { lines: [{ h: false, at: 0.5, from: 4, to: 32, w: 1, style: 'solid' }] } };
  const mark = { kind: 'box', name: 'checkbox', x: 18, y: 153, w: 16, h: 16, paint: { border: { widths: [1, 1, 1, 1], colors: Array(4).fill('#000000ff') } } };
  const edge = (x, y, height) => ({ type: 'rectangle', parent: 'f', width: 1, height, fills: [{}], transform: [1, 0, 0, 1, x, y] });
  const doc = { drawn: true, ...docOf({ a: edge(16, 145, 36), b: edge(18, 153, 16) }) };
  doc.nodes.f.children = ['a', 'b'];
  const judged = (records) => judge({ records, doc, frameId: 'f', picture: { differences: [] } }).reasons.filter((r) => r.endsWith('is drawn double'));
  assert.equal(judged([{ id: 'a', node: button }]).length, 1);
  assert.deepEqual(judged([{ id: 'a', node: button }, { id: 'b', node: { ...mark, paint: mark.paint } }]), []);
});

test('a shortened text that the layout of an instance moves more than a layout may is not shown by the instance', () => {
  // A centred component puts the text 1.7 px to the right of where the browser starts it.
  const label = (shortened) => ({ kind: 'text', x: 23.5, y: 32, w: 60, h: 16, align: 'left', style: { lineHeight: 16 }, lines: [{ text: 'alice \u2026', x: 23.5, w: 60 }], drawn: { shortened } });
  const judged = (x, shortened) => {
    const text = label(shortened);
    const record = { id: 'i', node: { kind: 'box', name: 'mock', x: 15.5, y: 30, w: 100, h: 20, kids: [text] }, children: [{ id: 't', node: text, children: [] }] };
    const doc = docOf({ i: { ...layer(15.5, 30, 100, 20), id: 'i', type: 'instance', children: ['t'] }, t: { id: 't', type: 'text', parent: 'i', characters: 'alice \u2026', width: 60, height: 16, transform: [1, 0, 0, 1, x, 2] } });
    return fault(record, doc, 'f');
  };
  assert.equal(judged(9.7, false), null);
  assert.equal(judged(8, true), null);
  assert.equal(judged(9.7, true), 'it would be out of place');
});
