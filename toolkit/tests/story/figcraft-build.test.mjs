// From a drawn tree to the parameters of node.create, and the automatic layouts of design D4. Neither a browser nor FigCraft is needed.

import test from 'node:test';
import assert from 'node:assert/strict';
import { assignIds, buildScreen, imageHash } from '../../skills/jois-figcraft-convert/convert/build.mjs';

const box = (x, y, w, h, more = {}) => ({ kind: 'box', name: 'mock', x, y, w, h, kids: [], ...more });
const style = { family: 'Arial', size: 14, weight: 700, italic: false, color: '#111111ff', lineHeight: 20, letterSpacing: 0, decoration: null };
const text = (x, y, lines, more = {}) => ({ kind: 'text', lines: lines.map((t) => ({ text: t, x, w: 100 })), style, align: 'left', limit: x + 110, x, y, w: 100, h: 20 * lines.length, ...more });
const widthOf = (node, line) => line.length * 5;
const built = (nodes, fixed) => buildScreen({ name: 'mock-screen', x: 7, y: 8, width: 400, height: 300 }, { fill: '#ffffffff', nodes }, widthOf, fixed);
const layer = (node) => built([node]).params.children[0];

test('the frame has the screen\'s name, size and place', () => {
  const { params } = built([]);
  assert.deepEqual([params.type, params.name, params.x, params.y, params.width, params.height], ['frame', 'mock-screen', 7, 8, 400, 300]);
  assert.deepEqual(params.props.fills, ['#ffffffff']);
});

test('a line of text becomes a text layer with its words, font, colour and alignment', () => {
  const made = layer(text(10, 20, ['Mock words'], { align: 'right' }));
  assert.equal(made.type, 'text');
  assert.equal(made.text, 'Mock words');
  assert.deepEqual([made.x, made.y], [60, 20], 'as wide as FigCraft makes it, ending where the original ends');
  assert.deepEqual(
    [made.props.fontFamily, made.props.fontSize, made.props.fontWeight, made.props.lineHeight, made.props.fills, made.props.textAlign],
    ['Arial', 14, 700, 20, ['#111111ff'], 'right'],
  );
});

test('wrapped lines are one paragraph when a width breaks them there, and keep the breaks when none does', () => {
  const wraps = layer(text(0, 0, ['aaaaaaaaaa aaaaaaaaaa', 'bbbbbbbbbb']));
  assert.deepEqual([wraps.text, wraps.props.textAutoResize], ['aaaaaaaaaa aaaaaaaaaa bbbbbbbbbb', 'height']);
  assert.ok(wraps.width >= 105 && wraps.width < 160, String(wraps.width));
  const forced = layer(text(0, 0, ['aaaaaaaaaaaaaaaaaaaa', 'b', 'cccccccccccccccccccccccccccccc']));
  assert.deepEqual([forced.text.split('\n').length, forced.props.textAutoResize], [3, 'widthAndHeight']);
});

test('a painted box keeps its fill, border, corners and shadow', () => {
  const paint = {
    fill: '#ff0000ff',
    border: { widths: [0, 0, 3, 0], colors: [null, null, '#00ff00ff', null] },
    radius: [4, 4, 0, 0],
    shadows: [{ x: 0, y: 2, blur: 8, spread: 1, color: '#00000026', inset: false }],
  };
  const made = layer(box(1, 2, 30, 40, { paint }));
  assert.deepEqual([made.type, made.x, made.y, made.width, made.height], ['rectangle', 1, 2, 30, 40]);
  assert.deepEqual([made.props.fills, made.props.strokes, made.props.strokeAlign, made.props.strokeBottomWeight, made.props.strokeTopWeight], [['#ff0000ff'], ['#00ff00ff'], 'inside', 3, 0]);
  assert.deepEqual(made.props.cornerRadius, [4, 4, 0, 0]);
  assert.deepEqual(made.props.effects, [{ type: 'dropShadow', offset: [0, 2], radius: 8, spread: 1, color: '#00000026' }]);
});

test('sides of different colours become a box each', () => {
  const made = layer(box(0, 0, 20, 10, { paint: { border: { widths: [0, 0, 1, 4], colors: [null, null, '#111111ff', '#222222ff'] } } }));
  assert.deepEqual(made.children.map((c) => [c.x, c.y, c.width, c.height, c.props.fills[0]]), [[0, 9, 20, 1, '#111111ff'], [0, 0, 4, 10, '#222222ff']]);
});

test('an image becomes a filled rectangle and a drawing is left for the second run', () => {
  const data = Buffer.from('mock image').toString('base64');
  const picture = layer({ kind: 'image', name: 'mock', x: 0, y: 0, w: 10, h: 10, data, fit: 'fit', radius: null });
  assert.deepEqual(picture.props.fills, [{ type: 'image', image: imageHash(data), scaleMode: 'fit' }]);
  const drawing = { kind: 'svg', name: 'mock', x: 5, y: 6, w: 8, h: 8, texts: [], markup: '<svg/>' };
  const made = built([box(2, 2, 50, 50, { kids: [box(3, 3, 4, 4), drawing] })]);
  assert.equal(made.params.children[0].children.length, 1);
  assert.deepEqual([made.drawings[0].index, made.drawings[0].x, made.drawings[0].y], [1, 3, 4]);
});

const items = (places) => places.map(([x, y, w, h]) => box(x, y, w, h));
const flex = (dir, justify, kids, size) => box(0, 0, ...size, { flow: { dir, justify, padding: [0, 0, 0, 0] }, kids });

test('a row with equal gaps is an automatic layout', () => {
  const made = built([flex('row', 'normal', items([[10, 5, 20, 20], [38, 5, 20, 20], [66, 5, 20, 20]]), [200, 30])]);
  const { layout, gap, padding, mainAlign, crossAlign } = made.params.children[0].props;
  assert.deepEqual([layout, gap, padding, mainAlign, crossAlign], ['horizontal', 8, [5, 0, 0, 10], 'min', 'min']);
  assert.deepEqual([made.auto.length, made.fixedCount], [1, 0]);
});

test('a column that spaces its items to both ends is an automatic layout', () => {
  const made = built([flex('column', 'space-between', items([[10, 0, 20, 10], [0, 45, 40, 10], [5, 90, 30, 10]]), [40, 100])]);
  const { layout, mainAlign, crossAlign } = made.params.children[0].props;
  assert.deepEqual([layout, mainAlign, crossAlign], ['vertical', 'spaceBetween', 'center']);
});

test('unequal gaps, and a layout that moved its items, keep fixed places and are counted', () => {
  const uneven = built([flex('row', 'normal', items([[0, 0, 20, 20], [28, 0, 20, 20], [70, 0, 20, 20]]), [200, 20])]);
  assert.deepEqual([uneven.params.children[0].props.layout, uneven.fixedCount], [undefined, 1]);
  const row = flex('row', 'normal', items([[0, 0, 20, 20], [28, 0, 20, 20]]), [100, 20]);
  const again = built([row], new Set([row]));
  assert.deepEqual([again.params.children[0].props.layout, again.fixedCount], [undefined, 1]);
});

test('the ids of a result are matched to the layers, past the boxes of the sides', () => {
  const made = built([box(0, 0, 20, 10, { kids: [box(1, 1, 2, 2)], paint: { border: { widths: [1, 1, 0, 0], colors: ['#111111ff', '#222222ff', null, null] } } })]);
  assignIds(made.record, { id: 1, children: [{ id: 2, children: [{ id: 3 }, { id: 4 }, { id: 5 }] }] });
  assert.equal(made.record.children[0].children[0].id, 5);
});
