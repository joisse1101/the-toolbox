// Which files canvas-export packs for a screen, and which screens it refuses because of a private link. The export is made up.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { htmlReferences, resolveReference } from '../../skills/jois-story-plan/canvas-export/references.mjs';
import { folderFiles } from './helpers/canvas-export-zip.mjs';
import { CARDS, HOME, LIVE, allComplete, tree, workspace } from './helpers/canvas-export-pack.mjs';

const RUNTIME = ['_runtime/react-dom.js', '_runtime/react.js', '_runtime/support.js'];
const BUNDLE = ['ds/mock/components/bundle.css', 'ds/mock/components/bundle.js', 'ds/mock/components/index.d.ts'];
const packed = (folder) => Object.keys(tree(folder)).sort();
const expected = (...files) => [...files, ...RUNTIME, ...BUNDLE, 'pack.json'].sort();
const screen = (body) => `<!DOCTYPE html><script src="./_runtime/support.js"></script><x-dc>${body}</x-dc>`;

test('two screens with shared files: one copy of each, byte for byte, and no other screen', async (t) => {
  const w = workspace(t);
  const extra = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`mock-other-${i}.dc.html`, screen('other')]));
  const r = await w.run([HOME, LIVE], { extra, check: allComplete });
  assert.equal(r.code, 0, [...r.errors, ...r.lines].join('\n'));
  assert.deepEqual(packed(w.out), expected('mock-home-desktop.dc.html', 'mock-live-desktop.dc.html', 'app/base.css', 'app/tokens.css', 'img/mock-logo.svg'));
  const source = folderFiles();
  for (const name of packed(w.out).filter((n) => n !== 'pack.json')) assert.ok(fs.readFileSync(path.join(w.out, name)).equals(source[name]), name);
});

test('a file loaded by a stylesheet, through url(...) or @import, is packed', async (t) => {
  const w = workspace(t);
  await w.run(['mock-sheet-desktop'], {
    extra: {
      'mock-sheet-desktop.dc.html': screen('<link rel="stylesheet" href="app/mock-sheet.css">'),
      'app/mock-sheet.css': '@import url("deep/mock.css");',
      'app/deep/mock.css': '.a{background:url(../../img/mock-logo.png)}',
      'img/mock-logo.png': 'mock',
    },
    check: allComplete,
  });
  assert.deepEqual(packed(w.out), ['_runtime/react-dom.js', '_runtime/react.js', '_runtime/support.js', 'app/deep/mock.css', 'app/mock-sheet.css', 'img/mock-logo.png', 'mock-sheet-desktop.dc.html', 'pack.json']);
});

test('a screen that imports another screen brings it and the files it loads', async (t) => {
  const w = workspace(t);
  const r = await w.run([CARDS], { check: allComplete });
  assert.equal(r.code, 0, r.lines.join('\n'));
  assert.deepEqual(packed(w.out), expected('mock-cards-desktop.dc.html', 'MockCard.dc.html', 'app/card.css'));
});

test('the types beside a packed bundle.js are packed too', async (t) => {
  const w = workspace(t);
  await w.run([LIVE]);
  assert.ok(packed(w.out).includes('ds/mock/components/index.d.ts'));
});

test('a zip entry or a reference that climbs out is not written and is named', async (t) => {
  const w = workspace(t);
  const r = await w.run(['mock-climb-desktop'], {
    extra: { '../outside.css': 'x', 'mock-climb-desktop.dc.html': screen('<link rel="stylesheet" href="../away.css">') },
    check: allComplete,
  });
  assert.equal(r.code, 3);
  const text = r.lines.join('\n');
  assert.match(text, /zip entry \.\.\/outside\.css names a path outside the folder/);
  assert.match(text, /mock-climb-desktop\.dc\.html loads \.\.\/away\.css, which is outside the folder/);
  assert.deepEqual(fs.readdirSync(path.dirname(w.out)), ['designs']);
  assert.equal(fs.existsSync(path.join(w.root, 'work', 'outside.css')), false);
});

test('a link to claude.ai leaves that screen out and keeps the other', async (t) => {
  const w = workspace(t);
  const r = await w.run([HOME, 'mock-link-desktop'], { extra: { 'mock-link-desktop.dc.html': screen('<a href="https://claude.ai/mock-path">c</a>') }, check: allComplete });
  assert.equal(r.code, 3);
  assert.match(r.lines.join('\n'), /refused mock-link-desktop: mock-link-desktop\.dc\.html holds a claude\.ai address on line 1/);
  assert.doesNotMatch(r.lines.join('\n'), /mock-path/);
  assert.equal(packed(w.out).includes('mock-link-desktop.dc.html'), false);
  assert.ok(packed(w.out).includes('mock-home-desktop.dc.html'));
  assert.doesNotMatch(tree(w.out)['pack.json'], /mock-link/);
});

test('a private link in a file a screen loads refuses every screen that loads it', async (t) => {
  for (const [name, text, found] of [
    ['app/tokens.css', '/* see https:\\/\\/claude.ai\\/mock-path */', /app\/tokens\.css holds a claude\.ai address/],
    ['ds/mock/components/bundle.js', 'const a = "/_blob/mock0123";', /bundle\.js holds a \/_blob\/ reference on line 1/],
    ['_runtime/support.js', '// claude.ai/mock-path', /_runtime\/support\.js holds a claude\.ai address/],
  ]) {
    const w = workspace(t);
    const r = await w.run([HOME], { extra: { [name]: text } });
    assert.equal(r.code, 1, name);
    assert.match(r.errors.join('\n'), found);
    assert.equal(tree(w.out), null);
  }
});

test('the runtime may name the _blob path, and a /_blob/ file the export holds is packed', async (t) => {
  const w = workspace(t);
  const r = await w.run(['mock-blob-desktop'], {
    extra: { '_runtime/support.js': 'const blob = "/_blob/abc";', 'mock-blob-desktop.dc.html': screen('<img src="/_blob/mock0123">'), '_blob/mock0123': 'mock' },
    check: allComplete,
  });
  assert.equal(r.code, 0, [...r.errors, ...r.lines].join('\n'));
  assert.ok(packed(w.out).includes('_blob/mock0123'));
});

test('harmless references are packed and reported as no problem', async (t) => {
  const w = workspace(t);
  const body = '<a href="https://example.com/help">h</a><a href="mailto:alice@example.com">m</a><link rel="stylesheet" href="https://fonts.example.com/css"><a href="{{ i.href }}">i</a><img src="{{ i.src }}"><p>Made with claude.ai.</p>';
  const r = await w.run(['mock-harmless-desktop'], { extra: { 'mock-harmless-desktop.dc.html': screen(body) }, check: allComplete });
  assert.equal(r.code, 0, [...r.errors, ...r.lines].join('\n'));
  assert.deepEqual(r.lines.filter((l) => !l.startsWith('wrote ')), ['mock-harmless-desktop: complete']);
});

test('a loaded file that the export does not hold makes the screen incomplete', async (t) => {
  const w = workspace(t);
  const r = await w.run(['mock-gap-desktop'], { extra: { 'mock-gap-desktop.dc.html': screen('<img src="img/mock-none.png">') }, check: allComplete });
  assert.equal(r.code, 3);
  assert.match(r.lines.join('\n'), /mock-gap-desktop: incomplete: .*loads img\/mock-none\.png, which is not in the export/);
});

test('a stem is matched the way claude.ai builds an artboard link', async (t) => {
  const w = workspace(t);
  const r = await w.run(['mock-area-mock-screen-v2'], { extra: { 'mock-area/mock screen.v2.dc.html': '<x-dc>x</x-dc>' }, check: allComplete });
  assert.equal(r.code, 0, [...r.errors, ...r.lines].join('\n'));
  assert.ok(packed(w.out).includes('mock-area/mock screen.v2.dc.html'));
});

test('references are read from tags and CSS only, never from the text of a script or a comment', () => {
  const html = `<!-- <img src="comment.png"> --><a href="other.dc.html">o</a><script src='a.js'>var src = all[from]; el.src="no.png"; url(no.png); row.href.replace(x)</script><img srcset="b.png 1x, c.png 2x"><div style="background:url(&quot;d.png&quot;)"></div><style>@import "e.css"; /* url(no.css) */</style><p>url(no.png)</p><dc-import name="MockCard"></dc-import>`;
  assert.deepEqual(htmlReferences(html), { references: ['a.js', 'b.png', 'c.png', 'd.png', 'e.css'], imports: ['MockCard'] });
});

test('a reference resolves from the folder of its file', () => {
  assert.deepEqual(resolveReference('app/tokens.css', '../img/mock%20a.png?v=1'), { path: 'img/mock a.png' });
  assert.deepEqual(resolveReference('a.css', '../b.css'), { outside: true });
  for (const value of ['', '#a', 'data:x', 'mailto:alice@example.com', 'https://example.com/', '//example.com/x', '{{ a }}']) assert.equal(resolveReference('a.css', value), null, value);
});
