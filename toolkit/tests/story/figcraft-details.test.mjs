// The small drawn details in the comparison, on made-up layers: each fault alone makes a screen poor. Neither a browser nor FigCraft is
// needed.

import test from 'node:test';
import assert from 'node:assert/strict';
import { judge } from '../../skills/jois-figcraft-convert/convert/compare.mjs';
import { fitText } from '../../skills/jois-figcraft-convert/convert/fit.mjs';

const ink = [{ type: 'solid', visible: true }];
const line = (at, more = {}) => ({ h: true, at, from: 0, to: 100, w: 1, style: 'solid', ...more });
const box = (drawn) => ({ kind: 'box', name: 'mock-box', x: 10, y: 10, w: 100, h: 40, drawn });
const text = (words, drawn) => ({ kind: 'text', lines: [{ text: words }], style: { lineHeight: 20 }, align: 'left', x: 10, y: 10, w: 100, h: 20, drawn });

const layer = (id, parent, type, x, y, width, height, more) => ({ id, parent, type, width, height, transform: [1, 0, 0, 1, x, y], ...more });
const frame = (...children) => ({ drawn: true, nodes: Object.fromEntries([layer(1, null, 'frame', 0, 0, 200, 100, { children: children.map((c) => c.id) }), ...children].map((n) => [n.id, n])) });
const stroke = () => ({ strokes: ink, strokeAlign: 'inside', strokeWeight: 1, strokeSides: [1, 0, 0, 0] });
const boxLayer = (more, id = 2, y = 10) => layer(id, 1, 'rectangle', 10, y, 100, 40, more);
const textLayer = (words, decoration) => layer(2, 1, 'text', 10, 10, 100, 20, { characters: words, textDecoration: decoration });

const reasons = (node, doc) => judge({ records: [{ node, id: 2 }], doc, frameId: 1, picture: { differences: [] } }).reasons;

test('a border that is there in its place and style is good', () => {
  assert.deepEqual(reasons(box({ lines: [line(0.5)] }), frame(boxLayer(stroke()))), []);
});

test('a dashed or dotted border drawn solid is poor and both styles are named', () => {
  for (const style of ['dashed', 'dotted']) {
    const found = reasons(box({ lines: [line(0.5, { style })] }), frame(boxLayer(stroke())));
    assert.match(found.join(), new RegExp(`${style} level edge of box "mock-box".*solid`));
  }
});

test('a missing outline is poor', () => {
  const lines = [line(0.5), line(-2, { from: -2, to: 102, w: 2 })];
  assert.match(reasons(box({ lines }), frame(boxLayer(stroke()))).join(), /edge of .* is missing/);
});

test('an edge more than 2 px out of place is poor, as of a field set whose border starts at its top', () => {
  assert.match(reasons(box({ lines: [line(9.5)] }), frame(boxLayer(stroke()))).join(), /edge of .* is missing/);
});

test('two lines where the original has one are poor', () => {
  const second = boxLayer(stroke(), 3, 11);
  assert.match(reasons(box({ lines: [line(0.5)] }), frame(boxLayer(stroke()), second)).join(), /drawn double/);
});

test('two lines that lie on one another in the original may lie side by side in the file', () => {
  // A message lies over the upper edge of a section; the section stands 1 px lower in the file.
  const records = [{ node: box({ lines: [line(0.5)] }), id: 2 }, { node: { ...box({ lines: [line(0.5)] }), name: 'mock-message' }, id: 3 }];
  const judged = (...layers) => judge({ records, doc: frame(...layers), frameId: 1, picture: { differences: [] } }).reasons;
  assert.deepEqual(judged(boxLayer(stroke(), 2, 11), boxLayer(stroke(), 3)), []);
  assert.match(judged(boxLayer(stroke(), 2, 11), boxLayer(stroke(), 3), boxLayer(stroke(), 4, 9)).join(), /drawn double/);
});

test('an outline that its own box cuts off is poor', () => {
  const node = { ...box(), paint: { outline: { width: 2, offset: 2, color: '#000000ff', style: 'solid' } } };
  const judged = (clip) => judge({ records: [{ node, id: 2, sideIds: [3] }], doc: frame(layer(2, 1, 'frame', 10, 10, 100, 40, { clip, children: [3] }), layer(3, 2, 'rectangle', -4, -4, 108, 48, {})), frameId: 1, picture: { differences: [] } }).reasons;
  assert.deepEqual(judged(false), []);
  assert.deepEqual(judged(true), ['the outline of box "mock-box" is cut off']);
});

test('a lost underline or strike-through is poor and names the text', () => {
  for (const decoration of ['underline', 'strikethrough']) {
    const node = text('Mock link', { decoration: [decoration] });
    assert.deepEqual(reasons(node, frame(textLayer('Mock link', decoration))), []);
    assert.deepEqual(reasons(node, frame(textLayer('Mock link'))), [`"Mock link" has no ${decoration}`]);
  }
});

test('a shortened text that lost its "…" is poor and gives what the file shows', () => {
  const node = text('Mock orders,…', { decoration: [], shortened: true });
  assert.match(reasons(node, frame(textLayer('Mock orders,'))).join(), /shows no "…".*Mock orders,/);
});

test('FigCraft calling a layer moved does not count where its place was measured here', () => {
  const differences = [{ kind: 'position', id: 2, name: 'mock-box', offset: { x: -10, y: 15 } }, { kind: 'position', id: 3, name: 'other', offset: { x: 9, y: 0 } }];
  const doc = frame(boxLayer(stroke()), layer(3, 1, 'rectangle', 20, 60, 10, 10, {}));
  const found = judge({ records: [{ node: box(), id: 2 }], doc, frameId: 1, picture: { differences } });
  assert.deepEqual(found.reasons, ['"other" looks moved by 9, 0 px']);
});

test('a line that FigCraft draws more than 1 px wider gets the spacing that gives it the width of the browser', () => {
  const node = { ...text('Mock word'), w: 45, style: { letterSpacing: 0 } };
  assert.deepEqual([fitText(node, () => 46.1).width, fitText(node, () => 46.1).letterSpacing < 0], [45, true]);
  assert.equal(fitText(node, () => 45.8).letterSpacing, undefined);
});
