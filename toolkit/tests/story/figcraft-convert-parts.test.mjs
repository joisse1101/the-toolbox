// Chosen screens, a run that stops and goes on, and what the converter refuses. The refusals need no tool; the runs are skipped
// without FigCraft or playwright-cli. Each of the three runs of the last test starts and closes a browser, which takes minutes on a busy
// computer, hence its long limit.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { convertExport } from '../../skills/jois-figcraft-convert/convert/convert-export.mjs';
import { exportFiles, readFigcraft, tools, workFolder } from './helpers/figcraft.mjs';

const { cli, skip } = tools();
const CONVERT = fileURLToPath(new URL('../../skills/jois-figcraft-convert/convert.mjs', import.meta.url));

test('an existing file is kept and the flag named; a zip that is no export writes nothing', async (t) => {
  const { root, write } = workFolder(t);
  const zip = write('mock-export.zip', exportFiles());
  const out = path.join(root, 'mock.figcraft');
  fs.writeFileSync(out, 'mock file');
  await assert.rejects(convertExport({ zip, out, cli }), /exists; add --replace/);
  assert.equal(fs.readFileSync(out, 'utf8'), 'mock file');

  const other = write('mock-pictures.zip', { 'mock.png': 'x' });
  await assert.rejects(convertExport({ zip: other, out: path.join(root, 'none.figcraft'), cli }), /not an "Entire project" export/);
  await assert.rejects(convertExport({ zip, out: path.join(root, 'none.figcraft'), cli, chosen: ['mock-none'] }), /no screen of the export is called mock-none/);
  assert.deepEqual(fs.readdirSync(root).sort(), ['mock-export.zip', 'mock-pictures.zip', 'mock.figcraft']);
});

test('the command line tells wrong usage and unusable input apart', { skip }, async () => {
  const run = (...args) => new Promise((resolve) => execFile(process.execPath, [CONVERT, ...args], { timeout: 30000 }, (error, stdout, stderr) => resolve({ code: error?.code ?? 0, stderr })));
  const [usage, unusable] = await Promise.all([run('mock.zip'), run('mock-none.zip', '--out', 'mock.figcraft')]);
  assert.equal(usage.code, 2);
  assert.match(usage.stderr, /Usage:/);
  assert.equal(unusable.code, 1);
  assert.match(unusable.stderr, /cannot be read/);
});

test('a stopped run goes on with the chosen screens, and a changed export starts over', { skip, timeout: 600000 }, async (t) => {
  const { root, write } = workFolder(t);
  const out = path.join(root, 'mock.figcraft');
  const chosen = ['mock-home-desktop', 'mock-live-desktop', 'mock-settings-mobile'];
  let said = [];
  const run = (zip, stop) => {
    said = [];
    const afterBatch = () => {
      if (stop) throw new Error('mock stop');
    };
    return convertExport({ zip, out, cli, chosen, batch: 1, say: (line) => said.push(line), afterBatch });
  };

  const zip = write('mock-export.zip', exportFiles());
  await assert.rejects(run(zip, true), /mock stop/);
  assert.ok(!fs.existsSync(out));

  const changed = write('mock-changed.zip', { ...exportFiles(), 'mock-new.txt': 'x' });
  await assert.rejects(run(changed, true), /mock stop/);
  assert.match(said.join('\n'), /starting over/);

  const result = await run(changed, false);
  assert.match(said.join('\n'), /going on: 1 of 3 screens are already converted/);
  assert.equal(said.filter((line) => line.startsWith('converted')).length, 2);
  assert.deepEqual(result.screens.map((s) => [s.name, s.result]), chosen.map((name) => [name, 'good']));
  const { pages } = await readFigcraft(cli, out);
  assert.deepEqual(pages.flatMap((p) => p.frames.map((f) => f.name)), chosen);
});
