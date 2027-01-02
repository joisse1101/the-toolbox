// Packing named screens out of a FigCraft file, against the installed FigCraft with a made-up file. Skipped when FigCraft is not
// installed. The pages are not compared with their pictures here; figcraft-pack-compare.test.mjs does that.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readArguments } from '../../skills/jois-figcraft-convert/pack.mjs';
import { withoutMetadata } from '../../skills/jois-figcraft-convert/pack/images.mjs';
import { ERROR, HIDDEN_WORDS, SIGNUP, figcraft, mockDesign, picture, temporary } from './helpers/figcraft-screens.mjs';

const PACK = fileURLToPath(new URL('../../skills/jois-figcraft-convert/pack.mjs', import.meta.url));
const EXPORT = fileURLToPath(new URL('../../skills/jois-story-plan/canvas-export.mjs', import.meta.url));
const { cli, skip } = figcraft();

const run = (args, env = {}) => {
  const done = spawnSync(process.execPath, [PACK, ...args], { encoding: 'utf8', env: { ...process.env, CANVAS_EXPORT_NO_BROWSER: '1', ...env } });
  return { code: done.status, out: done.stdout, err: done.stderr };
};
const files = (folder) => fs.readdirSync(folder).sort();
const bytesOf = (folder) => Object.fromEntries(files(folder).map((name) => [name, fs.readFileSync(path.join(folder, name))]));
const record = (folder) => JSON.parse(fs.readFileSync(path.join(folder, 'pack.json'), 'utf8'));
const fingerprint = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

test('the arguments of the pack', () => {
  assert.deepEqual(readArguments(['a.figcraft', '--screens', 'one', 'two', '--out', 'x']), { file: 'a.figcraft', screens: ['one', 'two'], out: 'x', replaceOlder: undefined });
  assert.equal(readArguments(['a.figcraft', '--out', 'x', '--replace-older', 'd', '--screens', 'one']).replaceOlder, 'd');
  for (const wrong of [[], ['a.figcraft'], ['a.figcraft', '--out', 'x'], ['a.figcraft', '--screens', '--out', 'x'], ['a.figcraft', '--screens', 'one', '--out', 'x', '--replace-older'], ['a.figcraft', '--screens', 'one', '--out', 'x', '--other']]) {
    assert.equal(readArguments(wrong), null, wrong.join(' '));
  }
});

test('the notes of a picture are taken out and its pixels stay', () => {
  const clean = withoutMetadata(picture([1, 2, 3]));
  assert.ok(!clean.includes('mock-picture-note'));
  assert.ok(clean.includes('IDAT'));
  const jpeg = Buffer.concat([Buffer.from('ffd8ffe10008457869660000', 'hex'), Buffer.from('fffe000b6d6f636b2d6e6f7465ffda0002ffd9', 'hex')]);
  assert.equal(withoutMetadata(jpeg).toString('hex'), 'ffd8ffda0002ffd9');
});

test('wrong usage and a file that is not there', () => {
  assert.equal(run([]).code, 2);
  const missing = run(['mock-none.figcraft', '--screens', SIGNUP, '--out', 'mock-out']);
  assert.equal(missing.code, 1);
  assert.match(missing.err, /mock-none\.figcraft cannot be read: there is no such file/);
  assert.ok(!fs.existsSync('mock-out'));
});

test('without FigCraft the script says so and writes nothing', (t) => {
  const root = temporary(t);
  const file = path.join(root, 'mock.figcraft');
  fs.writeFileSync(file, 'mock');
  const done = run([file, '--screens', SIGNUP, '--out', path.join(root, 'out')], { FIGCRAFT_CLI: path.join(root, 'mock-no-figcraft') });
  assert.equal(done.code, 1);
  assert.match(done.err, /FIGCRAFT_CLI names no file/);
  assert.deepEqual(fs.readdirSync(root), ['mock.figcraft']);
});

test('packing from a FigCraft file', { skip }, async (t) => {
  const root = temporary(t);
  const file = await mockDesign(cli, root, { fillers: 490 });
  const before = fingerprint(file);
  const out = path.join(root, 'pack');
  const first = run([file, '--screens', SIGNUP, ERROR, 'mock-unknown', '--out', out]);

  await t.test('two screens of a file with 500 are packed and an unknown one is named', () => {
    assert.equal(first.code, 3, first.err);
    assert.match(first.out, /^missing screen: mock-unknown is not in the file/m);
    assert.match(first.out, new RegExp(`^${SIGNUP}: not checked: `, 'm'));
    assert.match(first.out, /^wrote 2 screen\(s\), 8 file\(s\) and pack\.json to /m);
    const images = files(out).filter((name) => name.startsWith('img-'));
    assert.equal(images.length, 2);
    assert.deepEqual(files(out), [...images, 'pack.json', ...[SIGNUP, ERROR].flatMap((stem) => [`${stem}.html`, `${stem}.json`, `${stem}.png`])].sort());
    assert.deepEqual(record(out).screens.map((s) => [s.screen, s.path, s.result]), [SIGNUP, ERROR].map((stem) => [stem, `${stem}.html`, 'not checked']));
    assert.deepEqual(record(out).files, files(out).filter((name) => name !== 'pack.json'));
  });

  await t.test('the FigCraft file is not changed', () => assert.equal(fingerprint(file), before));

  await t.test('the structure names the component, its properties, the variable and the texts', () => {
    const { layers, variables } = JSON.parse(fs.readFileSync(path.join(out, `${SIGNUP}.json`), 'utf8'));
    const button = layers.children.find((layer) => layer.component === 'Button');
    assert.deepEqual(button.properties, { Label: 'Sign up', ShowHint: false });
    assert.equal(layers.children.find((layer) => layer.name === 'swatch').variables.fill, 'colour/brand');
    assert.equal(variables['colour/brand'].modes[0].value, '#CC2200');
    const title = layers.children.find((layer) => layer.name === 'title');
    assert.equal(title.text, 'Create your account, alice');
    assert.equal(title.font.size, 32);
  });

  await t.test('a variant is named by its set, and a drawing is a file beside the page', () => {
    const other = path.join(root, 'variants');
    assert.equal(run([file, '--screens', 'mock-variants', '--out', other]).code, 4);
    const [chip] = JSON.parse(fs.readFileSync(path.join(other, 'mock-variants.json'), 'utf8')).layers.children;
    assert.deepEqual([chip.component, chip.properties], ['Chip', { State: 'Hover' }]);
    const drawing = files(other).find((name) => name.endsWith('.svg'));
    assert.ok(drawing && record(other).files.includes(drawing));
    assert.ok(fs.readFileSync(path.join(other, 'mock-variants.html'), 'utf8').includes(`src="${drawing}"`));
  });

  await t.test('no file holds a hidden layer, a comment, a note of a picture, a path or a remote address', () => {
    for (const [name, bytes] of Object.entries(bytesOf(out))) {
      const content = bytes.toString('latin1');
      for (const word of [...HIDDEN_WORDS, 'mock-picture-note']) assert.ok(!content.includes(word), `${name} holds ${word}`);
      assert.ok(!content.includes(root) && !content.includes(root.replaceAll('\\', '/')), `${name} holds a machine path`);
      if (name.endsWith('.html')) assert.doesNotMatch(content, /(src|href)="https?:|url\(\s*["']?(https?:)?\/\//i, name);
    }
    const page = fs.readFileSync(path.join(out, `${SIGNUP}.html`), 'utf8');
    for (const name of files(out).filter((n) => n.startsWith('img-'))) assert.ok(page.includes(`url(${name})`), `the page does not use ${name}`);
    assert.doesNotMatch(page, /image\.png/);
  });

  await t.test('packing twice gives two folders that are the same', () => {
    const again = path.join(root, 'again');
    run([file, '--screens', ERROR, SIGNUP, '--out', again]);
    assert.deepEqual(bytesOf(again), bytesOf(out));
  });

  await t.test('canvas-export zip accepts the pack', () => {
    const zip = path.join(root, 'mock-pack.zip');
    const said = execFileSync(process.execPath, [EXPORT, 'zip', out, zip], { encoding: 'utf8' });
    assert.match(said, /with 9 files/);
  });

  await t.test('a screen with a claude.ai address is left out, and a doubled one is named', () => {
    const other = path.join(root, 'private');
    const done = run([file, '--screens', 'mock-private-link', 'mock-private-text', 'mock-private-target', 'mock-doubled', ERROR, '--out', other]);
    assert.equal(done.code, 3, done.err);
    for (const name of ['mock-private-link', 'mock-private-text', 'mock-private-target']) assert.match(done.out, new RegExp(`^refused ${name}: .*claude\\.ai address`, 'm'));
    assert.match(done.out, /^missing screen: mock-doubled fits more than one frame/m);
    assert.deepEqual(files(other), ['pack.json', `${ERROR}.html`, `${ERROR}.json`, `${ERROR}.png`]);
  });

  await t.test('nothing is written when no screen can be packed', () => {
    const none = path.join(root, 'none');
    const done = run([file, '--screens', 'mock-unknown', '--out', none]);
    assert.equal(done.code, 1);
    assert.match(done.err, /nothing was written/);
    assert.ok(!fs.existsSync(none));
  });

  await t.test('a missing font makes the screen incomplete and is named', () => {
    const other = path.join(root, 'font');
    const done = run([file, '--screens', 'mock-missing-font', '--out', other]);
    assert.equal(done.code, 3, done.err);
    assert.deepEqual(record(other).screens[0].problems, ['the font "Mock Missing Sans" is not installed, so the picture and the page show another one']);
  });

  await t.test('without the browser tool the files are kept and the screen is not checked', () => {
    const other = path.join(root, 'no-tool');
    const env = Object.fromEntries(Object.keys(process.env).filter((key) => key.toUpperCase() === 'PATH').map((key) => [key, '']));
    const done = run([file, '--screens', ERROR, '--out', other], { ...env, CANVAS_EXPORT_NO_BROWSER: '', FIGCRAFT_CLI: cli });
    assert.equal(done.code, 4, done.out + done.err);
    assert.equal(record(other).screens[0].result, 'not checked');
    assert.match(record(other).screens[0].reason, /playwright-cli was not found/);
    assert.deepEqual(files(other), ['pack.json', `${ERROR}.html`, `${ERROR}.json`, `${ERROR}.png`]);
  });

  await t.test('a file that cannot be opened stops the script', () => {
    const broken = path.join(root, 'broken.figcraft');
    fs.writeFileSync(broken, 'mock');
    const done = run([broken, '--screens', ERROR, '--out', path.join(root, 'broken-out')]);
    assert.equal(done.code, 1);
    assert.match(done.err, /could not be made/);
    assert.ok(!done.err.includes('copy.figcraft'));
    assert.ok(!fs.existsSync(path.join(root, 'broken-out')));
  });
});
