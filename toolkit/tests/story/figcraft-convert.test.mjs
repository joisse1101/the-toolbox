// The whole made-up export through the installed FigCraft, once: its pages and frames, the result of every screen, a link read back
// and the report. It is skipped without FigCraft or playwright-cli.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { convertExport, EXIT, reportFile } from '../../skills/jois-figcraft-convert/convert/convert-export.mjs';
import { exportFiles, readFigcraft, tools, workFolder } from './helpers/figcraft.mjs';

const { cli, skip } = tools();

const DESKTOP = ['mock-home-desktop', 'mock-live-desktop', 'mock-cards-desktop', 'MockCard', 'mock-table-desktop', 'mock-form-desktop', 'mock-dialog-desktop', 'mock-text-desktop'];

test('the made-up export becomes one file in which every screen is good', { skip, timeout: 240000 }, async (t) => {
  const { root, write } = workFolder(t);
  const zip = write('mock-export.zip', exportFiles());
  const before = fs.readFileSync(zip);
  const out = path.join(root, 'mock.figcraft');
  const result = await convertExport({ zip, out, cli });

  await t.test('every screen is good, and the report says so', () => {
    assert.deepEqual(result.screens.filter((s) => s.result !== 'good').map((s) => [s.name, s.reasons]), []);
    assert.equal(result.code, EXIT.good);
    const report = fs.readFileSync(reportFile(out), 'utf8');
    assert.match(report, /Screens: 9 \(9 good, 0 poor, 0 not checked\)/);
    assert.match(report, /link without a target in the file: mock-table-desktop to mock-none-desktop\.dc\.html/);
  });

  const { pages, nodes } = await readFigcraft(cli, out);
  const frame = (name) => pages.flatMap((p) => p.frames).find((f) => f.name === name);
  const inside = (node) => [node, ...(node.children ?? []).flatMap((id) => inside(nodes[id]))];
  const texts = (name) => inside(frame(name)).filter((n) => n.type === 'text').map((n) => n.characters);

  await t.test('one page per canvas page and one frame per screen, with its name and size', () => {
    assert.deepEqual(pages.map((p) => [p.name, p.frames.map((f) => f.name)]), [['Mock desktop', DESKTOP], ['Mock phone', ['mock-settings-mobile']]]);
    assert.deepEqual([frame('mock-settings-mobile').width, frame('mock-settings-mobile').height], [390, 844]);
  });

  await t.test('the content is layers: the filled-in list, the image, no hidden menu', () => {
    assert.ok(texts('mock-home-desktop').includes('First mock item') && texts('mock-home-desktop').includes('Second mock item'));
    assert.ok(inside(frame('mock-text-desktop')).some((n) => n.fills?.[0]?.type === 'image'));
    assert.ok(!texts('mock-dialog-desktop').includes('Hidden mock menu'));
    assert.ok(texts('mock-table-desktop').some((text) => text.endsWith('…')), 'the cell that the browser cuts');
  });

  await t.test('a link to another screen opens its frame', () => {
    const link = inside(frame('mock-home-desktop')).find((n) => n.characters === 'Live screen');
    assert.deepEqual(link.interactions.map((i) => [i.trigger.type, i.actions[0].type, i.actions[0].dest]), [['onClick', 'navigate', frame('mock-live-desktop').id]]);
  });

  await t.test('the export is unchanged and no working folder stays', () => {
    assert.ok(before.equals(fs.readFileSync(zip)));
    assert.ok(!fs.existsSync(`${out}.work`));
  });
});
