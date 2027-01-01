// The comparison of a frame with its original and the report (design D5), on made-up layers. Neither a browser nor FigCraft is needed.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { judge } from '../../skills/jois-figcraft-convert/convert/compare.mjs';
import { documentOf } from '../../skills/jois-figcraft-convert/convert/linked.mjs';
import { convertExport, EXIT, reportFile } from '../../skills/jois-figcraft-convert/convert/convert-export.mjs';
import { reportText } from '../../skills/jois-figcraft-convert/convert/report.mjs';
import { folderFiles, zipBytes } from './helpers/canvas-export-zip.mjs';

const style = { lineHeight: 20 };
const title = { kind: 'text', lines: [{ text: 'Mock title here' }], style, align: 'left', x: 10, y: 10, w: 100, h: 20 };
const button = { kind: 'box', name: 'button', x: 10, y: 50, w: 80, h: 30 };
const records = [{ node: title, id: 2 }, { node: button, id: 3 }];

const layers = ({ words = 'Mock title here', moved = 0, height = 20 } = {}) => ({
  nodes: {
    1: { id: 1, type: 'frame', children: [2, 3] },
    2: { id: 2, parent: 1, type: 'text', characters: words, width: 100, height, transform: [1, 0, 0, 1, 10, 10] },
    3: { id: 3, parent: 1, type: 'rectangle', width: 80, height: 30, transform: [1, 0, 0, 1, 10 + moved, 50] },
  },
});
const compared = (doc, picture = { differences: [] }) => judge({ records, doc, frameId: 1, picture });

test('a screen whose texts and places match is good, whatever looks different', () => {
  const differences = [{ kind: 'color', name: 'button' }, { kind: 'content', name: 'Mock title here' }];
  const found = compared(layers(), { differences });
  assert.deepEqual([found.result, found.reasons, found.notes.length], ['good', [], 2]);
});

test('a turned line of a drawing is measured by the box it covers', () => {
  // A magnifier: its handle starts at 13, 13 and is turned by 135 degrees, so it covers the box from 10.7 to 13.3.
  const drawing = { kind: 'svg', name: 'mock icon', x: 10, y: 10, w: 16, h: 16, texts: [], parts: [{ x: 10.67, y: 10.67, w: 2.66, h: 2.66 }] };
  const handle = (at) => ({ id: 3, type: 'LINE', name: 'Line', x: 13.33, y: 13.33, width: 3.77, height: 0, rotation: 135, absoluteBounds: { x: 100 + at, y: 200 + at, width: 2.67, height: 2.67 } });
  const found = (at) => {
    const doc = documentOf([{ id: 1, type: 'FRAME', width: 40, height: 40, children: [{ id: 2, type: 'FRAME', x: 10, y: 10, width: 16, height: 16, absoluteBounds: { x: 100, y: 200, width: 16, height: 16 }, children: [handle(at)] }] }]);
    const picture = { differences: [{ kind: 'position', id: 3, name: 'Line', offset: { x: -1, y: -8 } }] };
    return judge({ records: [{ node: drawing, id: 2 }], doc: { ...doc, drawn: false }, frameId: 1, picture });
  };
  assert.deepEqual([found(10.67).result, found(10.67).reasons], ['good', []]);
  // The same handle 5 px from where the browser drew it is still reported.
  assert.deepEqual(found(5.67).reasons, ['"Line" looks moved by -1, -8 px']);
});

test('a missing word makes a screen poor and is named', () => {
  const found = compared(layers({ words: 'Mock title' }));
  assert.equal(found.result, 'poor');
  assert.ok(found.reasons.includes('missing text: here'), found.reasons.join('; '));
});

test('an element 3 px out of place is poor and one 2 px out is not', () => {
  assert.equal(compared(layers({ moved: 2 })).result, 'good');
  const found = compared(layers({ moved: 3 }));
  assert.equal(found.result, 'poor');
  assert.match(found.reasons.join(), /box "button" is 3 px out of place/);
  const seen = compared(layers(), { differences: [{ kind: 'position', name: 'mock', offset: { x: -3, y: 0 } }] });
  assert.match(seen.reasons.join(), /looks moved by -3, 0 px/);
});

test('a move to outside the picture is no move, because nothing can have been found there', () => {
  const doc = layers();
  Object.assign(doc.nodes[1], { width: 200, height: 90 });
  // A layer whose place is not measured here; a measured one stands on its own measurement.
  doc.nodes[4] = { ...doc.nodes[2], id: 4 };
  const seen = (offset) => compared(doc, { differences: [{ kind: 'position', id: 4, name: 'mock', offset }] }).result;
  assert.equal(seen({ x: -16, y: 0 }), 'good');
  assert.equal(seen({ x: 0, y: 16 }), 'poor');
});

test('another number of lines is poor', () => {
  assert.match(compared(layers({ height: 40 })).reasons.join(), /has 2 lines and the original 1/);
});

test('without a picture a screen is not checked, never good', () => {
  const found = compared(layers(), { reason: 'mock reason' });
  assert.deepEqual([found.result, found.reasons], ['not checked', ['mock reason']]);
});

test('with no browser tool every screen is not checked with the reason, and the code says so', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'figcraft-compare-'));
  const before = process.env.CANVAS_EXPORT_NO_BROWSER;
  t.after(() => {
    fs.rmSync(root, { recursive: true, force: true });
    if (before === undefined) delete process.env.CANVAS_EXPORT_NO_BROWSER;
    else process.env.CANVAS_EXPORT_NO_BROWSER = before;
  });
  process.env.CANVAS_EXPORT_NO_BROWSER = '1';
  const zip = path.join(root, 'mock-export.zip');
  fs.writeFileSync(zip, zipBytes(folderFiles()));
  const out = path.join(root, 'mock.figcraft');
  const found = await convertExport({ zip, out, cli: 'mock-figcraft-cli' });
  assert.equal(found.code, EXIT.notChecked);
  assert.deepEqual([...new Set(found.screens.map((s) => s.result))], ['not checked']);
  assert.ok(!fs.existsSync(out));
  assert.match(fs.readFileSync(reportFile(out), 'utf8'), /mock-home-desktop: not checked - playwright-cli was not found/);
});

test('the report names the poor screen with its reason and counts what there is', () => {
  const screens = [
    { name: 'mock-one', result: 'good', layers: 3, auto: 1, fixed: 0 },
    { name: 'mock-two', result: 'poor', reasons: ['missing text: here'], layers: 2, auto: 0, fixed: 1, dropped: ['video'] },
  ];
  const report = reportText({ screens, unlinked: ['mock-one to mock-none.dc.html'], fonts: ['Mock Sans'], written: true });
  for (const line of ['Screens: 2 (1 good, 1 poor, 0 not checked)', 'Layers: 5', 'Automatic layouts: 1', 'Fixed layouts: 1', '- mock-two: poor - missing text: here', '- mock-two: video', 'mock-one to mock-none.dc.html', 'Mock Sans']) {
    assert.ok(report.includes(line), line);
  }
});
