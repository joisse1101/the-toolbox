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

  const { pages, nodes, opening } = await readFigcraft(cli, out);
  // By id, because a text on the canvas may have the name of a screen.
  const frame = (name) => nodes[result.screens.find((s) => s.name === name).frameId];
  const inside = (node) => [node, ...(node.children ?? []).flatMap((id) => inside(nodes[id]))];
  const texts = (name) => inside(frame(name)).filter((n) => n.type === 'text').map((n) => n.characters);

  await t.test('one page per canvas page and one frame per screen, with its name and size', () => {
    assert.deepEqual(pages.map((p) => [p.name, p.frames.map((f) => f.name)]), [['Mock desktop', DESKTOP], ['Mock phone', ['mock-settings-mobile']]]);
    assert.deepEqual([frame('mock-settings-mobile').width, frame('mock-settings-mobile').height], [390, 844]);
  });

  await t.test('the titles and notes lie at their place, and the file opens on the page the canvas opened on', () => {
    assert.deepEqual(pages[0].notes.map((n) => [n.characters, n.transform?.[4] ?? 0, n.transform?.[5] ?? 0]), [['Mock desktop screens', 0, -140], ['Ask Alice about this row.', -320, 0]]);
    const title = pages[0].notes[0];
    assert.ok(title.transform[5] + title.height <= (frame('mock-home-desktop').transform?.[5] ?? 0), 'the title is above its row');
    assert.equal(opening, pages[1].id);
    const report = fs.readFileSync(reportFile(out), 'utf8');
    assert.match(report, /- Mock desktop: 8 screens in the export, 8 in the file; 2 notes in the export, 2 in the file/);
    assert.match(report, /- Mock phone: 1 screens in the export, 1 in the file; 0 notes in the export, 0 in the file/);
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
