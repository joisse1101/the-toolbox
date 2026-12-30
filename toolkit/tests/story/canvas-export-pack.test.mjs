// The pack command of canvas-export: what it cannot use, the record pack.json, replacing an older pack and the exit codes.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { pack } from '../../skills/jois-story-plan/canvas-export/pack.mjs';
import { folderFiles, zipBytes } from './helpers/canvas-export-zip.mjs';
import { CARDS, HOME, LIVE, allComplete, tree, workspace } from './helpers/canvas-export-pack.mjs';

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'skills', 'jois-story-plan', 'canvas-export.mjs');
// The command line runs the real check, which this variable keeps from opening a browser.
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', env: { ...process.env, CANVAS_EXPORT_NO_BROWSER: '1' } });
const record = (folder) => JSON.parse(fs.readFileSync(path.join(folder, 'pack.json'), 'utf8'));

test('a zip of PNG files writes nothing and is said to be no "Entire project" export', async (t) => {
  const w = workspace(t);
  const r = await w.run([HOME], { files: { 'mock-home-desktop.png': 'x' } });
  assert.equal(r.code, 1);
  assert.match(r.errors.join(' '), /not an "Entire project" export/);
  assert.deepEqual(fs.readdirSync(w.root), ['mock-export.zip']);
});

test('a missing file and a file that is not a zip write nothing and say why', async (t) => {
  const w = workspace(t);
  const gone = await pack({ zip: path.join(w.root, 'mock-none.zip'), boards: [HOME], out: w.out });
  assert.equal(gone.code, 1);
  assert.match(gone.errors.join(' '), /cannot be read/);
  fs.writeFileSync(w.zip, 'mock text');
  const text = await pack({ zip: w.zip, boards: [HOME], out: w.out });
  assert.equal(text.code, 1);
  assert.match(text.errors.join(' '), /not a zip/);
  assert.equal(tree(w.out), null);
});

test('a screen added after the export is named and the others are packed', async (t) => {
  const w = workspace(t);
  const r = await w.run([HOME, 'mock-new-desktop'], { check: allComplete });
  assert.equal(r.code, 3);
  assert.match(r.lines.join('\n'), /missing screen: mock-new-desktop is not in the export/);
  assert.deepEqual(record(w.out).screens.map((s) => s.screen), [HOME]);
});

test('when no requested screen can be packed, nothing is written', async (t) => {
  const w = workspace(t);
  const r = await w.run(['mock-new-desktop']);
  assert.equal(r.code, 1);
  assert.match(r.errors.join('\n'), /mock-new-desktop is not in the export/);
  assert.equal(tree(w.out), null);
});

test('without a check each screen is recorded as not checked and the code says so', async (t) => {
  const w = workspace(t);
  const r = await w.run([HOME, LIVE]);
  assert.equal(r.code, 4);
  assert.deepEqual(record(w.out).screens.map((s) => [s.screen, s.path, s.result]), [
    [HOME, 'mock-home-desktop.dc.html', 'not checked'],
    [LIVE, 'mock-live-desktop.dc.html', 'not checked'],
  ]);
});

test('a check that fails or says nothing about a screen never makes it complete', async (t) => {
  for (const check of [async () => { throw new Error('mock failure'); }, async () => []]) {
    const w = workspace(t);
    const r = await w.run([HOME], { check });
    assert.equal(r.code, 4);
    assert.equal(record(w.out).screens[0].result, 'not checked');
    assert.ok(tree(w.out)['mock-home-desktop.dc.html']);
  }
});

test('the record names an incomplete screen and what is missing, with no link, machine path or time', async (t) => {
  const w = workspace(t);
  const check = async ({ dir, screens }) => [{ path: screens[0].path, result: 'incomplete', problems: [`Mock.Button is not defined at http://127.0.0.1:5000/a.js and ${path.join(dir, 'a.js')}`, 'shows {{ i.label }}'] }];
  const r = await w.run([LIVE], { check });
  assert.equal(r.code, 3);
  const found = record(w.out);
  assert.deepEqual(found.screens, [{ screen: LIVE, path: 'mock-live-desktop.dc.html', result: 'incomplete', problems: ['Mock.Button is not defined at <link> and <path>', 'shows {{ i.label }}'] }]);
  assert.deepEqual(Object.keys(found), ['screens', 'files']);
  assert.deepEqual(found.files, Object.keys(tree(w.out)).filter((n) => n !== 'pack.json').sort());
});

test('the same zip packed twice gives two identical folders, whatever order the screens were named in', async (t) => {
  const w = workspace(t);
  const second = path.join(w.root, 'work', 'again');
  await w.run([HOME, CARDS]);
  await w.run([CARDS, HOME], { into: second });
  assert.deepEqual(tree(second), tree(w.out));
  assert.deepEqual(fs.readdirSync(path.join(w.root, 'work')).sort(), ['again', 'designs']);
});

test('a dropped screen is removed with its files, and a file the user put there stays', async (t) => {
  const w = workspace(t);
  await w.run([HOME, CARDS]);
  fs.writeFileSync(path.join(w.out, 'notes.md'), 'mock notes');
  await w.run([HOME]);
  const files = tree(w.out);
  assert.equal(files['notes.md'], 'mock notes');
  for (const gone of ['mock-cards-desktop.dc.html', 'MockCard.dc.html', 'app/card.css']) assert.equal(gone in files, false, gone);
  assert.ok(files['mock-home-desktop.dc.html']);
  await w.run([LIVE]);
  assert.equal(fs.existsSync(path.join(w.out, 'app')), false);
});

test('a new pack that cannot be made leaves the older one as it was', async (t) => {
  const w = workspace(t);
  await w.run([HOME]);
  const before = tree(w.out);
  const broken = zipBytes(folderFiles());
  broken.write('mock', 0);
  fs.writeFileSync(w.zip, broken);
  assert.equal((await pack({ zip: w.zip, boards: [CARDS], out: w.out })).code, 1);
  assert.equal((await w.run(['mock-new-desktop'])).code, 1);
  // A file of the user's own stands where the new pack would write.
  fs.writeFileSync(path.join(w.out, 'MockCard.dc.html'), 'mine');
  const r = await w.run([CARDS]);
  assert.equal(r.code, 1);
  assert.match(r.errors.join(' '), /MockCard\.dc\.html is a file that no pack record lists/);
  assert.deepEqual(tree(w.out), { ...before, 'MockCard.dc.html': 'mine' });
  assert.deepEqual(fs.readdirSync(path.join(w.root, 'work')), ['designs']);
});

test('a record that cannot be read stops the pack, and a path in a record that leaves the folder is never removed', async (t) => {
  const w = workspace(t);
  await w.run([HOME]);
  fs.writeFileSync(path.join(w.root, 'work', 'keep.txt'), 'keep');
  fs.writeFileSync(path.join(w.out, 'pack.json'), '{"files":["../keep.txt"]}');
  await w.run([HOME]);
  assert.equal(fs.readFileSync(path.join(w.root, 'work', 'keep.txt'), 'utf8'), 'keep');
  fs.writeFileSync(path.join(w.out, 'pack.json'), '<<<<<<< mock');
  const r = await w.run([HOME]);
  assert.equal(r.code, 1);
  assert.match(r.errors.join(' '), /not a record this script wrote/);
});

test('the command line packs and exits 4, 3 for a missing screen, 1 for an unusable zip and 2 for wrong usage', (t) => {
  const w = workspace(t);
  fs.writeFileSync(w.zip, zipBytes(folderFiles()));
  const ok = run('pack', w.zip, '--boards', HOME, LIVE, '--out', w.out);
  assert.equal(ok.status, 4, ok.stderr);
  assert.match(ok.stdout, /mock-home-desktop: not checked: /);
  assert.equal(run('pack', w.zip, '--boards', HOME, 'mock-new-desktop', '--out', w.out).status, 3);
  assert.equal(run('pack', path.join(w.root, 'mock-none.zip'), '--boards', HOME, '--out', w.out).status, 1);
  for (const args of [[], ['pack'], ['pack', w.zip, '--out', w.out], ['pack', w.zip, '--boards', HOME], ['pack', w.zip, '--boards', '--out', w.out], ['status', w.out], ['pack', w.zip, '--mock', '--boards', HOME, '--out', w.out]]) {
    const r = run(...args);
    assert.equal(r.status, 2, args.join(' '));
    assert.match(r.stderr, /Usage: node canvas-export\.mjs pack/);
  }
});

// ---- --replace-older removes the older copies of the packed screens ----

// A slice's designs/ folder with copies in the older form, and the folder of the new pack inside it.
function redrawn(t) {
  const w = workspace(t);
  const designs = path.join(w.root, 'work', 'designs');
  fs.mkdirSync(designs, { recursive: true });
  for (const name of [`${HOME}.dc.html`, `${HOME}.html`, `${CARDS}.dc.html`, 'design-system.css', 'design-system.img-mock-logo.png', 'notes.md', 'mock-mine.txt']) fs.writeFileSync(path.join(designs, name), 'older');
  const into = path.join(designs, 'mock-pages');
  const files = () => fs.readdirSync(designs).sort();
  return { ...w, designs, into, files };
}

test('slice redrawn: the older copies of the packed screens go, the shared files go with the last one, and a file of the user stays', async (t) => {
  const w = redrawn(t);
  fs.writeFileSync(w.zip, zipBytes(folderFiles()));
  const first = await pack({ zip: w.zip, boards: [HOME], out: w.into, replaceOlder: w.designs, check: allComplete });
  assert.equal(first.code, 0, first.lines.join('\n'));
  assert.ok(first.lines.includes(`removed older copies from ${w.designs}: ${HOME}.dc.html, ${HOME}.html`), first.lines.join('\n'));
  assert.deepEqual(w.files(), ['design-system.css', 'design-system.img-mock-logo.png', `${CARDS}.dc.html`, 'mock-mine.txt', 'mock-pages', 'notes.md'].sort());
  const second = await pack({ zip: w.zip, boards: [HOME, CARDS], out: w.into, replaceOlder: w.designs, check: allComplete });
  assert.ok(second.lines.includes(`removed older copies from ${w.designs}: ${CARDS}.dc.html, design-system.css, design-system.img-mock-logo.png`), second.lines.join('\n'));
  assert.deepEqual(w.files(), ['mock-mine.txt', 'mock-pages', 'notes.md']);
  assert.ok(fs.existsSync(path.join(w.into, `${HOME}.dc.html`)));
  const third = await pack({ zip: w.zip, boards: [HOME], out: w.into, replaceOlder: w.designs, check: allComplete });
  assert.doesNotMatch(third.lines.join('\n'), /older cop/);
});

test('a missing screen keeps its older copy, and nothing is removed when no pack is made', async (t) => {
  const w = redrawn(t);
  fs.writeFileSync(path.join(w.designs, 'mock-new-desktop.html'), 'older');
  const before = w.files();
  const none = await w.run(['mock-new-desktop']);
  assert.equal(none.code, 1);
  fs.writeFileSync(w.zip, zipBytes(folderFiles()));
  assert.equal((await pack({ zip: w.zip, boards: ['mock-new-desktop'], out: w.into, replaceOlder: w.designs, check: allComplete })).code, 1);
  assert.deepEqual(w.files(), before);
  await pack({ zip: w.zip, boards: [HOME, 'mock-new-desktop'], out: w.into, replaceOlder: w.designs, check: allComplete });
  assert.ok(w.files().includes('mock-new-desktop.html'));
  assert.ok(w.files().includes('design-system.css'));
});

test('the command line takes --replace-older, needs a value for it and refuses the output folder itself', (t) => {
  const w = redrawn(t);
  fs.writeFileSync(w.zip, zipBytes(folderFiles()));
  const same = run('pack', w.zip, '--boards', HOME, '--out', w.designs, '--replace-older', w.designs);
  assert.equal(same.status, 1);
  assert.match(same.stderr, /--replace-older names the output folder itself/);
  assert.equal(run('pack', w.zip, '--boards', HOME, '--out', w.into, '--replace-older').status, 2);
  assert.ok(w.files().includes(`${HOME}.html`));
  const ok = run('pack', w.zip, '--boards', HOME, '--out', w.into, '--replace-older', w.designs);
  assert.equal(ok.status, 4, ok.stderr);
  assert.match(ok.stdout, /^removed older copies from .*: mock-home-desktop\.dc\.html, mock-home-desktop\.html$/m);
});
