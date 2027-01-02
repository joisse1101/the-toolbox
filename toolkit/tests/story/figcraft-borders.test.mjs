// Borders whose sides differ, on made-up boxes: where the box is rounded its sides follow the corners, and straight bars there are
// poor. Neither a browser nor FigCraft is needed.

import test from 'node:test';
import assert from 'node:assert/strict';
import { extraBoxes } from '../../skills/jois-figcraft-convert/convert/borders.mjs';
import { buildTree } from '../../skills/jois-figcraft-convert/convert/build.mjs';
import { judge } from '../../skills/jois-figcraft-convert/convert/compare.mjs';

const GREY = '#d9dadb';
const INK = '#1d1d1b';
const paint = (widths, colors, radius) => ({ radius: Array(4).fill(radius), border: { widths, colors } });
const ring = paint([2, 2, 2, 2], [INK, GREY, GREY, GREY], 999);
const accent = paint([1, 1, 1, 4], [GREY, GREY, GREY, INK], 8);
const missing = paint([0, 2, 2, 2], [null, GREY, INK, GREY], 12);

const near = (value, wanted) => assert.ok(Math.abs(value - wanted) < 0.1, `${value} is not near ${wanted}`);
const bounds = ({ x, y, width, height }) => [x, y, width, height];
const all = (values, wanted) => values.forEach((value, i) => near(value, wanted[i]));

test('the sides of a ring are arcs that meet on the diagonals', () => {
  const sides = extraBoxes(ring, 20, 20);
  assert.deepEqual(sides.map((s) => [s.type, s.props.fills[0]]), [['vector', INK], ['vector', GREY], ['vector', GREY], ['vector', GREY]]);
  const edge = 10 - 10 * Math.SQRT1_2;
  const inner = 10 - 8 * Math.SQRT1_2;
  all(bounds(sides[0]), [edge, 0, 20 - 2 * edge, inner]);
  all(bounds(sides[3]), [0, edge, inner, 20 - 2 * edge]);
  for (const side of sides) assert.match(side.path, /^M[\d. ]+C.* Z$/);
});

test('a thick left side of a rounded card runs round its two corners', () => {
  const left = extraBoxes(accent, 100, 40)[3];
  near(left.x, 0);
  assert.ok(left.y < 2 && left.y + left.height > 38, 'the side reaches into both corners');
  assert.ok(left.width >= 4 && left.width < 8);
});

test('beside a missing side its neighbours run round the corner up to its edge', () => {
  const sides = extraBoxes(missing, 100, 40);
  assert.deepEqual(sides.map((s) => s.side), [1, 2, 3]);
  near(sides[0].y, 0);
  near(sides[2].y, 0);
});

test('a box without rounding, or with a dashed side, keeps straight bars', () => {
  const dashed = { ...accent, border: { ...accent.border, styles: ['dashed', 'solid', 'solid', 'solid'] } };
  for (const square of [paint([1, 1, 1, 4], [GREY, GREY, GREY, INK], 0), { border: accent.border }, paint([1, 1, 1, 4], [GREY, GREY, GREY, INK], 2), dashed]) {
    const sides = extraBoxes(square, 100, 40);
    assert.deepEqual(sides.map((s) => s.type), Array(4).fill('rectangle'));
    assert.deepEqual(bounds(sides[3]), [0, 0, 4, 40]);
  }
});

test('a path is built without a width and height, and its colour binds as a fill', () => {
  const root = { kind: 'box', name: 'mock-box', x: 0, y: 0, w: 20, h: 20, paint: ring, kids: [] };
  const { params, record } = buildTree({ name: 'mock', x: 0, y: 0, width: 20, height: 20 }, root, () => 0);
  assert.equal(params.children.length, 4);
  assert.equal(params.children[0].width, undefined);
  assert.deepEqual(record.sideOf.map((s) => s.field), ['fill', 'fill', 'fill', 'fill']);
});

// The layers of the frame as FigCraft gives them back, for the sides as `drawn` draws them.
function judged(wanted, drawn, w, h) {
  const node = { kind: 'box', name: 'mock-box', x: 0, y: 0, w, h, paint: wanted };
  const radius = Math.min(wanted.radius[0], w / 2, h / 2);
  // The lines that the browser's page script reports: each side between the corners.
  node.drawn = { lines: wanted.border.widths.flatMap((width, i) => {
    const level = i % 2 === 0;
    const at = [width / 2, w - width / 2, h - width / 2, width / 2][i];
    return width && (level ? w : h) - 2 * radius >= 4 ? [{ h: level, at, from: radius, to: (level ? w : h) - radius, w: width, style: 'solid' }] : [];
  }) };
  const layers = extraBoxes(drawn, w, h).map((side, i) => ({ id: i + 2, type: side.type, width: side.width, height: side.height, transform: [1, 0, 0, 1, side.x, side.y], fills: [{ type: 'solid' }] }));
  const doc = { drawn: true, nodes: Object.fromEntries([{ id: 1, type: 'frame', width: w, height: h, children: layers.map((l) => l.id) }, ...layers].map((l) => [l.id, l])) };
  return judge({ records: [{ node, id: 1, sideIds: layers.map((l) => l.id) }], doc, frameId: 1, picture: { differences: [] } });
}

test('straight bars on a rounded box are poor, and the paths that follow its corners are good', () => {
  for (const [box, w, h] of [[ring, 20, 20], [accent, 100, 40], [missing, 100, 40]]) {
    const old = judged(box, { border: box.border }, w, h);
    assert.equal(old.result, 'poor');
    assert.ok(old.reasons.includes('the border of box "mock-box" is rounded in the original and has square corners in the file'), old.reasons.join('; '));
    assert.deepEqual(judged(box, box, w, h), { result: 'good', reasons: [], notes: [] });
  }
});
