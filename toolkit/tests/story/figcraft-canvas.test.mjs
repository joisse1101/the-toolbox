// The arrangement of a canvas as the converter reads it: pages in their order, titles and notes, the opening page and a page that the
// canvas does not list. Neither a browser nor FigCraft is needed.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { convertExport, EXIT, reportFile } from '../../skills/jois-figcraft-convert/convert/convert-export.mjs';
import { layoutOf } from '../../skills/jois-figcraft-convert/convert/export-screens.mjs';
import { workFolder } from './helpers/figcraft.mjs';

const pages = ['mock-main', 'mock-home', 'mock-list', 'mock-help'].map((id) => ({ id, name: id.replace('mock-', 'Mock ') }));
const board = (name, page, x = 0) => ({ file: `${name}.dc.html`, x, y: 300, w: 1440, h: 560, title: name, page });
const canvas = (over) => ({
  artboards: [board('mock-b', 'mock-home', 1540), board('mock-a', 'mock-home'), board('mock-c', 'mock-main', -100)],
  annotations: [{ id: 'row-1', x: 0, y: 40, w: 240, maxW: 3430, text: 'Mock home', kind: 'title1', page: 'mock-home' }],
  launch: { view: 'canvas', page: 'mock-home' },
  pages,
  ...over,
});
const entries = (over) => new Map([['canvas.json', () => Buffer.from(JSON.stringify(canvas(over)))]]);

test('several pages keep their order, their screens in drawing order, their places and their titles', () => {
  const layout = layoutOf(entries());
  assert.deepEqual(layout.pages.map((p) => [p.name, layout.screens.filter((s) => s.page === p.id).map((s) => s.name)]), [
    ['Mock main', ['mock-c']], ['Mock home', ['mock-b', 'mock-a']], ['Mock list', []], ['Mock help', []],
  ]);
  assert.deepEqual([layout.screens[2].x, layout.screens[2].y], [-100, 300]);
  assert.deepEqual(layout.pages[1].notes, [{ x: 0, y: 40, width: 240, maxWidth: 3430, text: 'Mock home', title: true }]);
  assert.equal(layout.opening, 'mock-home');
  assert.equal(layoutOf(entries({ launch: { view: 'canvas' } })).opening, 'mock-main');
  assert.deepEqual(layoutOf(entries(), ['mock-c']).pages.map((p) => p.name), ['Mock main']);
});

test('a screen on a page that the canvas does not list is named in the report and is not good', async (t) => {
  const { root, write } = workFolder(t);
  const zip = write('mock-export.zip', { '_runtime/support.js': '', 'canvas.json': JSON.stringify(canvas({ artboards: [board('mock-a', 'mock-gone')] })) });
  const out = path.join(root, 'mock.figcraft');
  process.env.CANVAS_EXPORT_NO_BROWSER = '1';
  t.after(() => delete process.env.CANVAS_EXPORT_NO_BROWSER);
  const result = await convertExport({ zip, out, cli: 'mock-none' });
  assert.equal(result.code, EXIT.poor);
  assert.match(fs.readFileSync(reportFile(out), 'utf8'), /- mock-a: poor - its page "mock-gone" is not in the canvas's page list/);
});
