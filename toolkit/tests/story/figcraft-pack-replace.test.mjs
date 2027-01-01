// A new pack from FigCraft takes the place of an older one in the same folder, one from a claude.ai export too, and removes only what
// the older record lists. Skipped when FigCraft is not installed.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { runScript } from '../../skills/jois-figcraft-convert/convert/figcraft-run.mjs';
import { makePack } from '../../skills/jois-figcraft-convert/pack/make.mjs';
import { allComplete, HOME, LIVE, tree, workspace } from './helpers/canvas-export-pack.mjs';
import { figcraft } from './helpers/figcraft-screens.mjs';

const { cli, skip } = figcraft();

// A FigCraft file whose frames have the names of screens of the made-up export.
async function design(root, names) {
  const file = path.join(root, 'mock.figcraft');
  const commands = names.map((name, i) => ({ command: 'node.create', params: { type: 'frame', name, x: i * 500, width: 400, height: 300, props: { fill: '#FFFFFF' } } }));
  await runScript({ cli, work: root, commands, output: file });
  return file;
}

test('a pack of a claude.ai export is replaced, and the user\'s files stay', { skip }, async (t) => {
  const { root, out, run } = workspace(t);
  assert.equal((await run([HOME, LIVE], { check: allComplete })).code, 0);
  const older = JSON.parse(fs.readFileSync(path.join(out, 'pack.json'), 'utf8')).files;
  fs.writeFileSync(path.join(out, 'mock-notes.txt'), 'mock user file');
  const file = await design(root, [HOME, LIVE]);

  const result = await makePack({ file, screens: [HOME, LIVE], out, check: allComplete });
  assert.equal(result.code, 0, [...result.errors, ...result.lines].join('\n'));
  const now = JSON.parse(fs.readFileSync(path.join(out, 'pack.json'), 'utf8')).files;
  assert.deepEqual(Object.keys(tree(out)).sort(), [...now, 'mock-notes.txt', 'pack.json'].sort());
  assert.ok(older.some((name) => name.startsWith('_runtime/')));
  assert.ok(older.every((name) => now.includes(name) || !fs.existsSync(path.join(out, name))));
  assert.ok(!fs.existsSync(path.join(out, '_runtime')));

  await t.test('a screen that is packed no more loses its files', async () => {
    assert.equal((await makePack({ file, screens: [HOME], out, check: allComplete })).code, 0);
    assert.deepEqual(Object.keys(tree(out)).sort(), ['mock-notes.txt', 'pack.json', `${HOME}.html`, `${HOME}.json`, `${HOME}.png`].sort());
  });

  await t.test('a file no record lists is not overwritten', async () => {
    const other = path.join(root, 'other');
    fs.mkdirSync(other);
    fs.writeFileSync(path.join(other, `${HOME}.html`), 'mock user page');
    const refused = await makePack({ file, screens: [HOME], out: other, check: allComplete });
    assert.equal(refused.code, 1);
    assert.match(refused.errors.join('\n'), /no pack record lists/);
    assert.deepEqual(tree(other), { [`${HOME}.html`]: 'mock user page' });
  });

  await t.test('--replace-older removes the flat copies of the packed screens', async () => {
    const copies = path.join(root, 'copies');
    fs.mkdirSync(copies);
    for (const name of [`${HOME}.dc.html`, `${LIVE}.html`, 'design-system.css', 'mock-notes.txt']) fs.writeFileSync(path.join(copies, name), 'mock');
    const done = await makePack({ file, screens: [HOME], out: path.join(copies, 'mock-canvas'), replaceOlder: copies, check: allComplete });
    assert.equal(done.code, 0);
    assert.match(done.lines.at(-1), new RegExp(`^removed older copies from .*: ${HOME}\\.dc\\.html$`));
    assert.ok(fs.existsSync(path.join(copies, `${LIVE}.html`)), 'the copy of a screen that was not packed stays');
    const same = await makePack({ file, screens: [HOME], out: copies, replaceOlder: copies, check: allComplete });
    assert.equal(same.code, 1);
  });
});
