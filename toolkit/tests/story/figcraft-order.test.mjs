// The paint order, the error ring, the clipped field text and the wrapped inline box, on made-up trees and a made-up screen. The
// screen needs playwright-cli and is skipped without it.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findTool, TOOL } from '../../skills/jois-story-plan/canvas-export/browser.mjs';
import { cutProblems, orderProblems, turnProblems } from '../../skills/jois-figcraft-convert/convert/compare.mjs';
import { inPaintOrder, paintedIn, wrongPair } from '../../skills/jois-figcraft-convert/convert/paint-order.mjs';
import { readScreens } from '../../skills/jois-figcraft-convert/convert/read-screens.mjs';

const skip = findTool() ? false : `${TOOL} is not installed, so the page script is not tested`;

const all = (nodes) => nodes.flatMap((node) => [node, ...all(node.kids ?? [])]);
const box = (name, x, y, w, h, key, kids = [], more = {}) => ({ kind: 'box', name, x, y, w, h, key, kids, paint: { fill: '#ffffffff' }, ...more });
const names = (nodes) => all(nodes).map((n) => n.name);

test('an early panel painted over a later sibling of its wrapper is lifted out to lie over it', () => {
  const panel = box('panel', 0, 20, 100, 80, [1, 3]);
  const wrap = box('wrap', 0, 0, 100, 20, [-0.5, 2], [panel]);
  const button = box('button', 0, 40, 100, 20, [-0.5, 4]);
  const nodes = inPaintOrder([wrap, button]);
  assert.deepEqual(names(nodes), ['wrap', 'button', 'panel']);
  assert.equal(panel.y, 20);
  assert.equal(wrongPair(paintedIn({ kids: nodes })), null);
});

test('a use of a component moves as a whole, and what does not overlap stays in its wrapper', () => {
  const panel = box('panel', 0, 20, 100, 80, [1, 3]);
  const use = box('use', 0, 0, 100, 20, [-0.5, 2], [panel], { mount: {} });
  assert.deepEqual(names(inPaintOrder([box('dialog', 0, 0, 100, 100, [-0.5, 1], [use, box('button', 0, 40, 100, 20, [-0.5, 4])])])), ['dialog', 'button', 'use', 'panel']);
  const apart = [box('wrap', 0, 0, 100, 20, [-0.5, 1], [box('panel', 0, 0, 10, 10, [1, 2])]), box('button', 0, 40, 100, 20, [-0.5, 3])];
  assert.deepEqual(names(inPaintOrder(apart)), ['wrap', 'panel', 'button']);
});

test('layers that overlap the other way round than in the original are reported', () => {
  const nodes = [box('panel', 0, 0, 50, 50, [1, 1]), box('button', 10, 10, 50, 50, [-0.5, 2])];
  const doc = { nodes: { frame: { children: ['a', 'b'] }, a: {}, b: {} } };
  const records = [{ node: nodes[0], id: 'a' }, { node: nodes[1], id: 'b' }];
  assert.match(orderProblems(records, doc, 'frame')[0], /"panel" is drawn under box "button"/);
  doc.nodes.frame.children.reverse();
  assert.deepEqual(orderProblems(records, doc, 'frame'), []);
});

test('an icon of an instance that a scrolled panel hides is not drawn under the button below the panel', () => {
  const icon = { kind: 'svg', name: 'mock-icon', x: 10, y: 60, w: 16, h: 16, key: [1, 2] };
  const panel = box('panel', 0, 0, 100, 50, [-0.5, 1], [icon], { clip: true });
  const button = box('button', 0, 55, 100, 30, [-0.5, 3]);
  // The instance is matched to a copy of the drawing it stands for.
  const copy = { ...icon };
  const doc = { nodes: { frame: { children: ['p', 'b'] }, p: { children: ['i'] }, i: { children: ['d'] }, d: {}, b: {} } };
  const inner = { node: copy, id: 'd', children: [] };
  const records = (clip) => [{ node: { ...panel, clip }, id: 'p' }, { node: { kind: 'box' }, source: icon, id: 'i', children: [inner] }, inner, { node: button, id: 'b' }];
  assert.deepEqual(orderProblems(records(true), doc, 'frame'), []);
  assert.equal(orderProblems(records(false), doc, 'frame').length, 1);
});

const SCREEN = `<!doctype html><meta charset="utf-8"><style>body{margin:0;font:14px/20px Arial,sans-serif}
.wrap{position:relative;height:30px}.list{position:absolute;z-index:3;top:25px;width:200px;height:80px;background:#fff}
.next{height:30px;width:200px;background:#06c}.help{position:relative;width:200px;background:#eee}
input{width:100px;border:1px solid #c00;box-shadow:inset 0 0 0 1px #c00;padding:0 20px 0 4px}
p{width:120px;margin:40px 0 0}code{background:#ccc;border-radius:4px;padding:0 3px;text-decoration:underline}</style>
<div><div><div class="wrap"><div class="list">Mock list</div></div></div><div class="next">Mock button</div><div class="help">Mock help</div></div>
<input value="Mock value that is much longer than its field"><p>Mock <code>mock-alice mock-bob mock-carol</code></p>`;

test('the walk orders layers as painted, keeps an error ring, cuts a long value and boxes each line', { skip, timeout: 120000 }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'figcraft-order-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'mock-order.dc.html'), SCREEN);
  const [{ tree }] = await readScreens({ dir, screens: [{ path: 'mock-order.dc.html', width: 400, height: 300 }], pictures: path.join(dir, 'pictures') });
  const nodes = all(tree.nodes);
  const order = nodes.map((n) => n.name);
  assert.ok(order.indexOf('list') > order.indexOf('next') && order.indexOf('list') > order.indexOf('help'), order.join(' '));
  assert.equal(wrongPair(paintedIn({ kids: tree.nodes })), null);
  assert.deepEqual(nodes.find((n) => n.name === 'input').paint.border.widths, [2, 2, 2, 2]);
  const cutText = nodes.find((n) => n.name === 'field text');
  assert.ok(cutText.clip && cutText.kids[0].w > cutText.w);
  const lines = nodes.filter((n) => n.name === 'code');
  assert.ok(lines.length > 1, 'one box per line');
  assert.deepEqual([lines[0].paint.radius, lines.at(-1).paint.radius], [[4, 0, 0, 4], [0, 4, 4, 0]]);
});

test('an upright layer of a turned drawing and an absent cut word are reported', () => {
  const drawing = { kind: 'svg', name: 'mock-chevron', marks: [{ x: 18, y: 15 }, { x: 6, y: 15 }] };
  const vertices = [{ x: 0, y: 0 }, { x: 6, y: 6 }, { x: 12, y: 0 }];
  const doc = { nodes: { d: { children: ['v'] }, v: { type: 'vector', transform: [1, 0, 0, 1, 6, 9], network: { vertices } }, frame: { children: ['t'] }, t: { type: 'text', characters: 'Mock cut' } } };
  assert.match(turnProblems([{ node: drawing, id: 'd' }], doc)[0], /turned/);
  doc.nodes.v.network.vertices = [{ x: 12, y: 6 }, { x: 6, y: 0 }, { x: 0, y: 6 }];
  assert.deepEqual(turnProblems([{ node: drawing, id: 'd' }], doc), []);
  assert.deepEqual(cutProblems([{ node: { cutTexts: ['Mock', 'cut'] } }], doc, 'frame'), []);
  assert.match(cutProblems([{ node: { cutTexts: ['orders'] } }], doc, 'frame')[0], /orders/);
});

const EDGE = `<!doctype html><meta charset="utf-8"><style>body{margin:0;font:14px/20px Arial,sans-serif;height:100px;overflow:hidden}
svg{transform:rotate(180deg)}p{position:absolute;margin:0;top:88px}</style>
<svg width="24" height="24" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" fill="none" stroke="#000"/></svg><p>Mock orders</p>`;

test('the walk carries a turn into the drawing and keeps a line that the bottom edge cuts', { skip, timeout: 120000 }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'figcraft-edge-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'mock-edge.dc.html'), EDGE);
  const [{ tree }] = await readScreens({ dir, screens: [{ path: 'mock-edge.dc.html', width: 200, height: 100 }], pictures: path.join(dir, 'pictures') });
  const nodes = all(tree.nodes);
  const svg = nodes.find((n) => n.kind === 'svg');
  assert.match(svg.markup, /matrix\(-1 0 0 -1 24 24\)/);
  assert.deepEqual(svg.marks.map((m) => [Math.round(m.x), Math.round(m.y)]), [[18, 15], [6, 15]]);
  assert.ok(nodes.some((n) => n.kind === 'text' && n.lines[0].text === 'Mock orders'));
  assert.deepEqual(tree.cutTexts, ['Mock', 'orders']);
});
