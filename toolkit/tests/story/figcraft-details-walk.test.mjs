// The page script and the layers built from it, on a made-up screen with each kind of small detail. It needs playwright-cli and is
// skipped without it.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findTool, TOOL } from '../../skills/jois-story-plan/canvas-export/browser.mjs';
import { extraBoxes, isStroke, strokeProps } from '../../skills/jois-figcraft-convert/convert/borders.mjs';
import { readScreens } from '../../skills/jois-figcraft-convert/convert/read-screens.mjs';

const skip = findTool() ? false : `${TOOL} is not installed, so the page script is not tested`;

const SCREEN = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;font:14px/20px Arial,sans-serif}div,p{width:200px;margin:8px}
table{border-collapse:collapse}td{border:1px solid #333;width:60px}
.dash{border:1px dashed #333}.out{outline:2px solid #c00;outline-offset:2px}.clamp{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;width:90px}
.cut{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:90px}
</style><div class="dash">Mock dashed</div><div class="out">Mock outline</div>
<fieldset style="width:200px;border:1px solid #333"><legend>Mock legend</legend>Mock field</fieldset>
<table><tr><td>Mock a</td><td>Mock b</td></tr></table>
<p><a href="x.html" style="text-decoration:underline"><span>Mock link</span></a> <s>Mock struck</s></p>
<p class="cut">Mock orders, mock invoices, mock things</p><p class="clamp">Mock alice and mock bob and mock carol and mock jdoe</p>
<p>▾ Mock group ⚠</p><p class="cut" style="width:8px">Words cut to one letter</p>`;

const all = (nodes) => nodes.flatMap((node) => [node, ...all(node.kids ?? [])]);

test('the drawn tree holds each detail as the browser draws it', { skip, timeout: 120000 }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'figcraft-details-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'mock-details.dc.html'), SCREEN);
  const [{ tree }] = await readScreens({ dir, screens: [{ path: 'mock-details.dc.html', width: 400, height: 500 }], pictures: path.join(dir, 'pictures') });
  const nodes = all(tree.nodes);
  const boxed = (name) => nodes.find((n) => n.kind === 'box' && n.name === name);
  const textWith = (words) => nodes.find((n) => n.kind === 'text' && n.lines.some((l) => l.text.includes(words)));

  assert.equal(boxed('dash').drawn.lines[0].style, 'dashed');
  assert.equal(boxed('out').paint.outline.offset, 2);
  assert.equal(boxed('out').drawn.lines.length, 4);
  const field = boxed('fieldset');
  assert.ok(field.paint.border.notch.top > 5, 'the border starts in the middle of the legend');
  assert.equal(field.drawn.lines.filter((l) => l.h).length, 3, 'the top edge is in two parts');
  assert.ok(boxed('td').paint.border.collapsed);
  assert.deepEqual(textWith('Mock link').drawn.decoration, ['underline']);
  assert.equal(textWith('Mock link').style.decoration, 'underline');
  assert.deepEqual(textWith('Mock struck').drawn.decoration, ['strikethrough']);
  assert.ok(nodes.some((n) => n.kind === 'text' && n.lines[0].text === 'W'), 'the first letter stays, without "…"');
  assert.match(textWith('Mock order').lines[0].text, /…$/);
  assert.match(textWith('Mock alice').lines.at(-1).text, /…$/);
  assert.equal(textWith('Mock alice').lines.length, 2);
  const symbol = textWith('⚠');
  assert.deepEqual([symbol.symbol, symbol.lines[0].text], [true, '⚠']);
  assert.ok(symbol.style.family && symbol.style.family !== 'Arial', `the browser draws it with ${symbol.style.family}`);
});

const HIDDEN = `<!doctype html><meta charset="utf-8"><style>body{margin:0;font:14px/20px Arial,sans-serif}
.only{position:absolute;width:300px;height:20px;overflow:hidden;clip:rect(0,0,0,0)}.path{clip-path:inset(50%)}.flow{clip:rect(0,0,0,0)}
textarea{display:block;margin:20px;width:100px;height:40px;border:1px solid #c00;outline:2px solid #000;outline-offset:2px;resize:none;font:inherit}
.clamp{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;width:60px;position:absolute;top:178px}
</style><span class="only">Mock unseen</span><div class="path">Mock pathed</div><div class="flow">Mock shown</div>
<textarea>Mock reason that is much longer than the box it stands in and so is cut off at its end</textarea>
<div class="clamp">Mock alice mock bob mock carol mock jdoe</div>`;

test('what a style cuts away is left out, a ring around a cut text stays, and a line above a hidden one has no "…"', { skip, timeout: 120000 }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'figcraft-hidden-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'mock-hidden.dc.html'), HIDDEN);
  const [{ tree }] = await readScreens({ dir, screens: [{ path: 'mock-hidden.dc.html', width: 400, height: 200 }], pictures: path.join(dir, 'pictures') });
  const nodes = all(tree.nodes);
  const words = nodes.filter((n) => n.kind === 'text').flatMap((n) => n.lines.map((l) => l.text));
  assert.ok(!words.some((text) => /unseen|pathed/.test(text)));
  // `clip` does nothing to an element in the flow.
  assert.ok(words.includes('Mock shown'));
  const ringed = nodes.find((n) => n.paint?.outline);
  assert.equal(ringed.clip, false);
  assert.deepEqual(ringed.kids.map((kid) => [kid.name, kid.clip, kid.w, kid.h]), [['content', true, ringed.w, ringed.h]]);
  assert.ok(words.includes('Mock') && !words.some((text) => text.includes('…')), words.join(' | '));
});

const PANEL = `<!doctype html><meta charset="utf-8"><style>body{margin:0;font:14px/20px Arial,sans-serif}
.stack{display:flex;flex-direction:column;gap:8px;width:200px}.wrap{height:30px;background:#eee}.card{height:60px;background:#ddd}
.panel{position:absolute;z-index:2;top:20px;width:100px;height:80px;background:#fff}</style>
<div class="stack"><div class="wrap"><div class="panel">Mock panel</div></div><div class="card">Mock card</div></div>`;

test('a panel that hangs out of its wrapper over a later sibling is the upper layer', { skip, timeout: 120000 }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'figcraft-panel-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'mock-panel.dc.html'), PANEL);
  const [{ tree }] = await readScreens({ dir, screens: [{ path: 'mock-panel.dc.html', width: 400, height: 200 }], pictures: path.join(dir, 'pictures') });
  // Later layers lie over earlier ones, so the wrapper comes after the card that its panel covers.
  assert.deepEqual(all(tree.nodes).map((n) => n.name).filter((name) => name === 'card' || name === 'wrap'), ['card', 'wrap']);
});

test('a border that one stroke cannot draw becomes boxes of its own', () => {
  const solid = { widths: [1, 1, 1, 1], colors: Array(4).fill('#333333ff'), styles: Array(4).fill('solid') };
  assert.ok(isStroke(solid));
  assert.deepEqual(strokeProps({ ...solid, styles: Array(4).fill('dashed') }).dashes, [3, 3]);
  const notched = extraBoxes({ border: { ...solid, notch: { top: 8, from: 10, to: 60 } } }, 100, 50);
  assert.deepEqual(notched.map((b) => [b.x, b.y, b.width]).slice(0, 2), [[0, 8, 10], [60, 8, 40]]);
  const collapsed = extraBoxes({ border: { ...solid, collapsed: true } }, 100, 50);
  assert.deepEqual(collapsed.map((b) => (b.width > b.height ? b.y : b.x)), [-0.5, 99.5, 49.5, -0.5]);
  const [outline] = extraBoxes({ outline: { width: 2, offset: 2, color: '#cc0000ff', style: 'solid' } }, 100, 50);
  assert.deepEqual([outline.x, outline.width, outline.height], [-4, 108, 58]);
});
