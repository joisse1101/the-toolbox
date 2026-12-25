// bundle-artboard.mjs makes a saved artboard open on its own: stylesheet link, filled holes, rewritten links, no canvas script.
// The boards under fixtures/boards/ are made-up mock content.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { bundleArtboards, bundleBoard } from '../../skills/jois-story-plan/bundle-artboard.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BOARDS = path.join(HERE, 'fixtures', 'boards');
const SCRIPT = path.join(HERE, '..', '..', 'skills', 'jois-story-plan', 'bundle-artboard.mjs');
const STATIC = path.join(BOARDS, 'mock-settings-desktop.dc.html');
const LOGIC = path.join(BOARDS, 'mock-logic-desktop.dc.html');
const CSS = path.join(BOARDS, 'mock-design-system.css');

// A temp folder holding an `out` folder; the siblings of `out` let a test see that nothing is written beside it.
function workspace() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bundle-artboard-'));
  return { root, out: path.join(root, 'work', 'out'), cleanup: () => fs.rmSync(root, { recursive: true }) };
}

test('a static board is bundled: stylesheet linked, canvas wrapper and scripts dropped, holes filled, links rewritten', () => {
  const w = workspace();
  try {
    const r = bundleArtboards({ boards: [STATIC], css: CSS, out: w.out });
    assert.equal(r.ok, true, r.errors?.join(' '));
    const html = fs.readFileSync(path.join(w.out, 'mock-settings-desktop.html'), 'utf8');
    assert.match(html, /<link rel="stylesheet" href="\.\/design-system\.css">/);
    assert.doesNotMatch(html, /_blob|support\.js|text\/x-dc|<x-dc>|<\/x-dc>|<helmet>|<\/helmet>|\{\{/);
    assert.match(html, /<style>body\{margin:0\}<\/style>/);
    assert.match(html, /data-theme="dark"/);
    assert.match(html, /<h1>Mock settings<\/h1>/);
    assert.deepEqual(r.boards[0], { file: STATIC, stem: 'mock-settings-desktop', unfilled: [], scripted: false, blobs: ['mock0123456789abcdef'], scripts: [] });
    assert.deepEqual(r.leftovers, []);
    assert.doesNotMatch(r.text, /\/_blob\/ links|script tags/);
    assert.equal(fs.readFileSync(path.join(w.out, 'design-system.css'), 'utf8'), fs.readFileSync(CSS, 'utf8'));
  } finally {
    w.cleanup();
  }
});

test('a link to another board names <stem>.html', () => {
  const w = workspace();
  try {
    bundleArtboards({ boards: [STATIC], css: CSS, out: w.out });
    const html = fs.readFileSync(path.join(w.out, 'mock-settings-desktop.html'), 'utf8');
    assert.match(html, /<a href="mock-other-desktop\.html">Other screen<\/a>/);
    assert.doesNotMatch(html, /\.dc\.html/);
  } finally {
    w.cleanup();
  }
});

test('a board with logic is reported as having dropped scripted behaviour, and a static one is not', () => {
  const w = workspace();
  try {
    const r = bundleArtboards({ boards: [STATIC, LOGIC], css: CSS, out: w.out });
    assert.equal(r.ok, true, r.errors?.join(' '));
    assert.deepEqual(r.boards.map((b) => b.scripted), [false, true]);
    assert.match(r.text, /mock-logic-desktop\.html: .*scripted behaviour dropped/);
    assert.match(r.text, /mock-settings-desktop\.html: .*no scripted behaviour/);
    assert.doesNotMatch(fs.readFileSync(path.join(w.out, 'mock-logic-desktop.html'), 'utf8'), /DCLogic|setState/);
  } finally {
    w.cleanup();
  }
});

test('a hole with no default stays in the board and is named, and a hole with a default is filled either way it is spelled', () => {
  const w = workspace();
  try {
    const r = bundleArtboards({ boards: [LOGIC], css: CSS, out: w.out });
    const html = fs.readFileSync(path.join(w.out, 'mock-logic-desktop.html'), 'utf8');
    assert.deepEqual(r.boards[0].unfilled, ['mode']);
    assert.match(html, /data-open="false"/);
    assert.match(html, /data-mode="\{\{mode\}\}"/);
    assert.match(r.text, /mock-logic-desktop\.html: unfilled holes: mode;/);
  } finally {
    w.cleanup();
  }
});

test('nothing is written outside --out', () => {
  const w = workspace();
  try {
    const r = bundleArtboards({ boards: [STATIC, LOGIC], css: CSS, out: w.out });
    assert.equal(r.ok, true, r.errors?.join(' '));
    assert.deepEqual(fs.readdirSync(w.out).sort(), ['design-system.css', 'mock-logic-desktop.html', 'mock-settings-desktop.html']);
    assert.deepEqual(fs.readdirSync(path.join(w.root, 'work')), ['out']);
    assert.deepEqual(fs.readdirSync(w.root), ['work']);
    assert.deepEqual(fs.readdirSync(BOARDS).sort(), ['mock-bundle-script-desktop.dc.html', 'mock-design-system.css', 'mock-logic-desktop.dc.html', 'mock-settings-desktop.dc.html', 'mock-style-blob-desktop.dc.html', 'mock-two-sheets-desktop.dc.html']);
  } finally {
    w.cleanup();
  }
});

test('a missing stylesheet or board writes nothing and names the file', () => {
  const w = workspace();
  try {
    const r = bundleArtboards({ boards: [STATIC, path.join(BOARDS, 'missing.dc.html')], css: path.join(BOARDS, 'missing.css'), out: w.out });
    assert.equal(r.ok, false);
    assert.equal(r.errors.length, 2);
    assert.equal(fs.existsSync(w.out), false);
  } finally {
    w.cleanup();
  }
});

test('the command line prints a line per board, exits 0, and exits 2 without --css or --out', () => {
  const w = workspace();
  try {
    const ok = spawnSync(process.execPath, [SCRIPT, STATIC, LOGIC, '--css', CSS, '--out', w.out], { encoding: 'utf8' });
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /mock-settings-desktop\.html: no unfilled holes; no scripted behaviour/);
    assert.match(ok.stdout, /wrote 2 boards and design-system\.css/);
    const usage = spawnSync(process.execPath, [SCRIPT, STATIC, '--out', w.out], { encoding: 'utf8' });
    assert.equal(usage.status, 2);
    assert.match(usage.stderr, /Usage: node bundle-artboard\.mjs/);
  } finally {
    w.cleanup();
  }
});

const TWO_SHEETS = path.join(BOARDS, 'mock-two-sheets-desktop.dc.html');
const BUNDLE_SCRIPT = path.join(BOARDS, 'mock-bundle-script-desktop.dc.html');
const STYLE_BLOB = path.join(BOARDS, 'mock-style-blob-desktop.dc.html');

const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

test('a board with two different /_blob/ hashes names both hashes and is a leftover for each', () => {
  const w = workspace();
  try {
    const r = bundleArtboards({ boards: [TWO_SHEETS], css: CSS, out: w.out });
    assert.equal(r.ok, true, r.errors?.join(' '));
    assert.deepEqual(r.boards[0].blobs, ['mock0123456789abcdef', 'mockfedcba9876543210']);
    assert.match(r.text, /mock-two-sheets-desktop\.html: \/_blob\/ links: mock0123456789abcdef, mockfedcba9876543210/);
    assert.deepEqual(r.leftovers.map((l) => l.reference), ['/_blob/mock0123456789abcdef', '/_blob/mockfedcba9876543210']);
  } finally {
    w.cleanup();
  }
});

test('a script tag other than support.js and the logic script is named', () => {
  const w = workspace();
  try {
    const r = bundleArtboards({ boards: [BUNDLE_SCRIPT], css: CSS, out: w.out });
    assert.deepEqual(r.boards[0].scripts, ['./bundle.js']);
    assert.match(r.text, /mock-bundle-script-desktop\.html: script tags: \.\/bundle\.js/);
    assert.deepEqual(r.leftovers, [{ file: 'mock-bundle-script-desktop.html', reference: './bundle.js' }]);
  } finally {
    w.cleanup();
  }
});

test('a clean board exits 0 and prints no leftover line', () => {
  const w = workspace();
  try {
    const r = run(STATIC, '--css', CSS, '--out', w.out);
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stdout, /_blob|claude\.ai/);
  } finally {
    w.cleanup();
  }
});

test('each leftover board exits 3 with a named line, and still writes its files', () => {
  const cases = [
    [TWO_SHEETS, /^mock-two-sheets-desktop\.html: \/_blob\/mockfedcba9876543210$/m],
    [BUNDLE_SCRIPT, /^mock-bundle-script-desktop\.html: \.\/bundle\.js$/m],
    [STYLE_BLOB, /^mock-style-blob-desktop\.html: \/_blob\/mock0123456789abcdef$/m],
  ];
  for (const [board, line] of cases) {
    const w = workspace();
    try {
      const r = run(board, '--css', CSS, '--out', w.out);
      assert.equal(r.status, 3, `${path.basename(board)}: ${r.stderr}`);
      assert.match(r.stdout, line);
      assert.equal(fs.existsSync(path.join(w.out, `${stemName(board)}.html`)), true);
      assert.equal(fs.existsSync(path.join(w.out, 'design-system.css')), true);
    } finally {
      w.cleanup();
    }
  }
});

function stemName(file) {
  return path.basename(file).replace('.dc.html', '');
}

// A folder of finished boards for --scan-only, with one file one level down.
function makeScanFolder(files) {
  const w = workspace();
  fs.mkdirSync(path.join(w.root, 'zip', 'sub'), { recursive: true });
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(w.root, 'zip', name), text);
  return { ...w, dir: path.join(w.root, 'zip') };
}

test('a sibling board link and a same-page anchor are not reported; a mailto and another site are notes, a claude.ai stylesheet is a hit', () => {
  const f = makeScanFolder({
    'a.html': '<a href="#top">up</a><a href="b.html">b</a><a href="./b.html#x">b</a><img src="./logo.png"><a href="mailto:alice@example.com">m</a><a href="https://example.com/p">e</a>',
    'logo.png': 'x',
    'sub/c.html': '<link rel="stylesheet" href="https://claude.ai/mock-path/s.css">',
  });
  try {
    const r = run('--scan-only', f.dir);
    assert.equal(r.status, 3, r.stderr);
    assert.match(r.stdout, /^note: a\.html: mailto:alice@example\.com$/m);
    assert.match(r.stdout, /^note: a\.html: https:\/\/example\.com\/p$/m);
    assert.match(r.stdout, /^sub\/c\.html: https:\/\/claude\.ai\/mock-path\/s\.css$/m);
    assert.doesNotMatch(r.stdout, /#top|b\.html|logo\.png/);
  } finally {
    f.cleanup();
  }
});

test('--scan-only on a clean folder exits 0 and writes no file', () => {
  const f = makeScanFolder({ 'a.html': '<a href="#top">up</a><a href="b.html">b</a><link rel="stylesheet" href="./s.css">', 's.css': 'body{}' });
  try {
    const before = fs.readdirSync(f.root, { recursive: true }).sort();
    const r = run('--scan-only', f.dir);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /scanned 1 html file in .*: 0 leftover references/);
    assert.deepEqual(fs.readdirSync(f.root, { recursive: true }).sort(), before);
  } finally {
    f.cleanup();
  }
});

// --scan-only reads every depth, so write-issue unzips a given zip into a folder of its own, away from the raw boards of the export.
test('--scan-only exits 0 on one clean page and 3 once a raw board lies in a subfolder', () => {
  const f = makeScanFolder({ 'a.html': '<a href="#top">up</a>' });
  try {
    assert.equal(run('--scan-only', f.dir).status, 0);
    fs.writeFileSync(path.join(f.dir, 'sub', 'mock-board-desktop.dc.html'), '<link rel="stylesheet" href="/_blob/mock0123456789abcdef">');
    const r = run('--scan-only', f.dir);
    assert.equal(r.status, 3, r.stderr);
    assert.match(r.stdout, /^sub\/mock-board-desktop\.dc\.html: \/_blob\/mock0123456789abcdef$/m);
  } finally {
    f.cleanup();
  }
});

test('exit codes 1 and 2 keep their meaning', () => {
  const w = workspace();
  try {
    assert.equal(run(STATIC, '--css', path.join(BOARDS, 'missing.css'), '--out', w.out).status, 1);
    assert.equal(run('--scan-only', path.join(w.root, 'missing')).status, 1);
    assert.equal(run(STATIC, '--out', w.out).status, 2);
    assert.equal(run('--scan-only').status, 2);
    assert.equal(run('--scan-only', w.root, STATIC).status, 2);
  } finally {
    w.cleanup();
  }
});

test('a spaced, single-quoted, unquoted or upper-case support script tag is stripped like the plain one', () => {
  const tags = [
    '<script src = "./support.js"></script>',
    "<script src='./support.js'></script>",
    '<script src=./support.js></script>',
    '<SCRIPT SRC = "./SUPPORT.JS"></SCRIPT>',
  ];
  for (const tag of tags) {
    const r = bundleBoard(`<head>${tag}<link rel=stylesheet href=/_blob/mock1></head>`);
    assert.doesNotMatch(r.html, /support/i, tag);
    assert.match(r.html, /href="\.\/design-system\.css"/);
    assert.deepEqual(r.scripts, [], tag);
  }
});

test('a script tag with an unquoted or spaced src is named', () => {
  assert.deepEqual(bundleBoard('<script src = "./one.js"></script><script src=./two.js></script><script>1</script>').scripts, ['./one.js', './two.js', 'inline script']);
});

test('--scan-only reads every quoting style, srcset and @import, and does not flag data: URIs', () => {
  const f = makeScanFolder({
    'a.html': [
      "<a href='mailto:bob@example.com'>m</a>",
      '<a href=https://example.com/unquoted>u</a>',
      '<a HREF = "javascript:void(0)">j</a>',
      '<img src="data:image/png;base64,AAAA">',
      '<img srcset="./logo.png 1x, https://example.com/big.png 2x">',
      '<style>@import "https://example.com/a.css"; @import \'./local.css\'; .x{background:url(data:image/gif;base64,AAAA)}</style>',
      '<a href="//example.com/x">h</a>',
      '<img src="/mock/logo.png">',
    ].join('\r\n'),
    'logo.png': 'x',
    'local.css': 'x',
  });
  try {
    const r = run('--scan-only', f.dir);
    assert.equal(r.status, 3, r.stderr);
    const lines = r.stdout.split(/\r?\n/).filter((l) => l.includes('a.html: '));
    assert.deepEqual([...lines].sort(), [
      'a.html: /mock/logo.png',
      'note: a.html: mailto:bob@example.com',
      'note: a.html: https://example.com/unquoted',
      'note: a.html: javascript:void(0)',
      'note: a.html: //example.com/x',
      'note: a.html: https://example.com/big.png',
      'note: a.html: https://example.com/a.css',
    ].sort());
    assert.doesNotMatch(r.stdout, /data:|\.\/logo\.png|local\.css|\r/);
  } finally {
    f.cleanup();
  }
});

test('a ../ path to an existing file outside the folder is a hit', () => {
  const f = makeScanFolder({ 'a.html': '<link rel="stylesheet" href="../outside.css"><img src="sub/../ok.png">', 'ok.png': 'x' });
  try {
    fs.writeFileSync(path.join(f.root, 'outside.css'), 'x');
    const r = run('--scan-only', f.dir);
    assert.equal(r.status, 3, r.stderr);
    assert.match(r.stdout, /^a\.html: \.\.\/outside\.css$/m);
    assert.doesNotMatch(r.stdout, /ok\.png/);
  } finally {
    f.cleanup();
  }
});

test('a folder with no html file exits 1 and says so on stderr', () => {
  const f = makeScanFolder({ 'readme.txt': 'x' });
  try {
    const r = run('--scan-only', f.dir);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /no html files in /);
  } finally {
    f.cleanup();
  }
});

test('a repeated reference is reported once, an entity-encoded copy counts as the same, and a long one is cut at 80 characters', () => {
  const long = `https://example.com/${'a'.repeat(120)}`;
  const f = makeScanFolder({
    'a.html': `<a href="https://example.com/p?x=1&amp;y=2">1</a><a href="https://example.com/p?x=1&y=2">2</a><a href='https://example.com/p?x=1&y=2'>3</a><a href="${long}">4</a><img src="mock-missing.png"><img src="mock-missing.png">`,
  });
  try {
    const r = run('--scan-only', f.dir);
    assert.equal(r.status, 3, r.stderr);
    assert.equal(r.stdout.split('\n').filter((l) => l.startsWith('note: a.html: https://example.com/p?x=1&y=2')).length, 1);
    assert.equal(r.stdout.split('\n').filter((l) => l === 'a.html: mock-missing.png').length, 1);
    const cut = r.stdout.split('\n').find((l) => l.includes('aaaa'));
    assert.equal(cut, `note: a.html: ${long.slice(0, 79)}…`);
  } finally {
    f.cleanup();
  }
});

test('the scan of the written file, not the hash list, is what flags a single-hash board', () => {
  const w = workspace();
  try {
    const r = bundleArtboards({ boards: [STYLE_BLOB], css: CSS, out: w.out });
    assert.equal(r.boards[0].blobs.length, 1);
    assert.deepEqual(r.leftovers, [{ file: 'mock-style-blob-desktop.html', reference: '/_blob/mock0123456789abcdef' }]);
  } finally {
    w.cleanup();
  }
});

// Bundles one made-up board through the command line. -> { status, lines: the leftover and note lines }
function runBoard(body) {
  const w = workspace();
  try {
    const board = path.join(w.root, 'mock-board-desktop.dc.html');
    fs.writeFileSync(board, `<x-dc>${body}</x-dc>`);
    const r = run(board, '--css', CSS, '--out', w.out);
    return { status: r.status, lines: r.stdout.split('\n').filter((l) => /^(?:note: )?mock-board-desktop\.html: (?!no unfilled|unfilled holes)/.test(l)).sort() };
  } finally {
    w.cleanup();
  }
}

const noted = (reference) => `note: mock-board-desktop.html: ${reference}`;
const leftOver = (reference) => `mock-board-desktop.html: ${reference}`;

test('links the reader follows are notes and exit 0', () => {
  const r = runBoard('<a href="/settings">s</a><a href="mailto:alice@example.com">m</a><a title="a>b" href="https://example.com/help">h</a>');
  assert.equal(r.status, 0);
  assert.deepEqual(r.lines, [noted('/settings'), noted('https://example.com/help'), noted('mailto:alice@example.com')]);
});

test('a web font stylesheet is a note and exits 0', () => {
  const r = runBoard('<link rel="stylesheet" href="https://fonts.example.com/css">');
  assert.equal(r.status, 0);
  assert.deepEqual(r.lines, [noted('https://fonts.example.com/css')]);
});

test('an unfilled hole is a note and exits 0, in a link and in a srcset', () => {
  const r = runBoard('<a href="{{ r.href }}">r</a><img srcset="{{ r.src }} 2x">');
  assert.equal(r.status, 0);
  assert.deepEqual(r.lines, [noted('{{ r.href }}'), noted('{{ r.src }}')]);
});

test('a link to claude.ai is a leftover and exits 3', () => {
  const r = runBoard('<a href="https://claude.ai/mock-path">c</a>');
  assert.equal(r.status, 3);
  assert.deepEqual(r.lines, [leftOver('https://claude.ai/mock-path')]);
});

test('a missing stylesheet or image is a leftover and exits 3, and is not also a note when a link names it', () => {
  const r = runBoard('<link rel="stylesheet" href="app/tokens.css"><img src="/img/logo.png"><a href="/img/logo.png">l</a>');
  assert.equal(r.status, 3);
  assert.deepEqual(r.lines, [leftOver('/img/logo.png'), leftOver('app/tokens.css')]);
});

test('--scan-only on a folder that holds only notes prints them, writes nothing and exits 0', () => {
  const f = makeScanFolder({ 'a.html': '<a href="/settings">s</a><area href="mailto:bob@example.com">', 'sub/c.html': '<img src="https://example.com/i.png">' });
  try {
    const before = fs.readdirSync(f.root, { recursive: true }).sort();
    const r = run('--scan-only', f.dir);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.stdout.split('\n').filter((l) => l.startsWith('note: ')), ['note: a.html: /settings', 'note: a.html: mailto:bob@example.com', 'note: sub/c.html: https://example.com/i.png']);
    assert.match(r.stdout, /scanned 2 html files in .*: 0 leftover references, 3 notes/);
    assert.deepEqual(fs.readdirSync(f.root, { recursive: true }).sort(), before);
  } finally {
    f.cleanup();
  }
});

// ---- the canvas files a board links ----

const CANVAS = path.join(HERE, 'fixtures', 'canvas-files');
const canvasBoard = (name) => path.join(CANVAS, `${name}.dc.html`);
const read = (w, name) => fs.readFileSync(path.join(w.out, name), 'utf8');
const bundleCanvas = (w, ...names) => run(...names.map(canvasBoard), '--css', CSS, '--out', w.out);

// Writes made-up files into a temp folder and bundles the board among them; `named` is the --files folder, seen from the temp folder. -> { r, w }
function bundleTemp(body, files = {}, named) {
  const w = workspace();
  const dir = path.join(w.root, 'raw');
  for (const [name, text] of Object.entries({ 'mock-board-desktop.dc.html': `<x-dc>${body}</x-dc>`, ...files })) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  const extra = named ? ['--files', path.join(w.root, named)] : [];
  return { w, r: run(path.join(dir, 'mock-board-desktop.dc.html'), '--css', CSS, '--out', w.out, ...extra) };
}

test('a stylesheet two boards share is copied once, both boards link the copy and the script exits 0', () => {
  const w = workspace();
  try {
    const r = bundleCanvas(w, 'mock-home-desktop', 'mock-list-desktop');
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.deepEqual(fs.readdirSync(w.out).sort(), ['design-system.app-tokens.css', 'design-system.css', 'design-system.img-mock-logo.png', 'mock-home-desktop.html', 'mock-list-desktop.html']);
    assert.match(read(w, 'mock-home-desktop.html'), /href="\.\/design-system\.app-tokens\.css"/);
    assert.match(read(w, 'mock-list-desktop.html'), /href="\.\/design-system\.app-tokens\.css"/);
    assert.match(read(w, 'mock-list-desktop.html'), /@import "\.\/design-system\.app-tokens\.css";/);
    assert.doesNotMatch(r.stdout, /missing canvas file|components not shown/);
  } finally {
    w.cleanup();
  }
});

test('an image is copied as bytes and every way of loading it is rewritten', () => {
  const w = workspace();
  try {
    bundleCanvas(w, 'mock-home-desktop');
    assert.deepEqual(fs.readFileSync(path.join(w.out, 'design-system.img-mock-logo.png')), fs.readFileSync(path.join(CANVAS, 'img', 'mock-logo.png')));
    const html = read(w, 'mock-home-desktop.html');
    assert.match(html, /<img src="\.\/design-system\.img-mock-logo\.png" alt="mock">/);
    assert.match(html, /srcset="\.\/design-system\.img-mock-logo\.png 1x, \.\/design-system\.img-mock-logo\.png#x 2x"/);
    assert.match(html, /url\(&quot;\.\/design-system\.img-mock-logo\.png&quot;\)/);
    assert.match(html, /<a href="https:\/\/example\.com\/help">/);
  } finally {
    w.cleanup();
  }
});

test('a reference inside a copied stylesheet is a leftover of the copied file', () => {
  const w = workspace();
  try {
    const r = bundleCanvas(w, 'mock-fonts-desktop');
    assert.equal(r.status, 3, r.stderr);
    assert.match(r.stdout, /^design-system\.app-fonts\.css: \.\.\/fonts\/mock\.woff2$/m);
    assert.doesNotMatch(r.stdout, /missing canvas file/);
  } finally {
    w.cleanup();
  }
});

test('a path that climbs out of the board folder copies nothing and is a leftover', () => {
  const { w, r } = bundleTemp('<link rel="stylesheet" href="../outside.css">', { '../outside.css': 'body{}' });
  try {
    assert.equal(r.status, 3, r.stderr);
    assert.deepEqual(fs.readdirSync(w.out).sort(), ['design-system.css', 'mock-board-desktop.html']);
    assert.match(r.stdout, /^mock-board-desktop\.html: \.\.\/outside\.css$/m);
    assert.doesNotMatch(r.stdout, /missing canvas file/);
  } finally {
    w.cleanup();
  }
});

test('two paths that give one name exit 1, name both and write nothing', () => {
  const { w, r } = bundleTemp('<link rel="stylesheet" href="app/a-b.css"><link rel="stylesheet" href="app/a/b.css">', { 'app/a-b.css': 'a{}', 'app/a/b.css': 'b{}' });
  try {
    assert.equal(r.status, 1);
    assert.match(r.stderr, /app\/a-b\.css and app\/a\/b\.css would both be copied as design-system\.app-a-b\.css/);
    assert.equal(fs.existsSync(w.out), false);
  } finally {
    w.cleanup();
  }
});

// ---- what is missing ----

test('a file that is not saved is named once by its path on the canvas, and the script exits 3', () => {
  const { w, r } = bundleTemp('<link rel="stylesheet" href="app/tokens.css"><link rel="stylesheet" href="./app/tokens.css?v=1"><img src="img/mock.png"><a href="app/notes.txt">n</a>');
  try {
    assert.equal(r.status, 3, r.stderr);
    assert.deepEqual(r.stdout.split('\n').filter((l) => l.startsWith('missing canvas file:')), ['missing canvas file: project/app/tokens.css', 'missing canvas file: project/img/mock.png']);
    assert.match(r.stdout, /^mock-board-desktop\.html: app\/tokens\.css$/m);
  } finally {
    w.cleanup();
  }
});

test('a script of the canvas is not copied, its live components are named once and the script exits 3', () => {
  const w = workspace();
  try {
    const r = bundleCanvas(w, 'mock-live-desktop');
    assert.equal(r.status, 3, r.stderr);
    assert.match(r.stdout, /^mock-live-desktop\.html: components not shown: Mock\.Button, Mock\.Field$/m);
    assert.match(r.stdout, /^mock-live-desktop\.html: ds\/mock\/components\/bundle\.js$/m);
    assert.doesNotMatch(r.stdout, /missing canvas file/);
    assert.deepEqual(fs.readdirSync(w.out).sort(), ['design-system.css', 'design-system.ds-mock-components-bundle.css', 'mock-live-desktop.html']);
  } finally {
    w.cleanup();
  }
});

// ---- a named folder for the canvas files ----

const SHEET_LINK = '<link rel="stylesheet" href="app/tokens.css">';

test('a named folder wins over a file saved beside the board', () => {
  const { w, r } = bundleTemp(SHEET_LINK, { 'app/tokens.css': 'old{}', '../mock-files/app/tokens.css': 'new{}' }, 'mock-files');
  try {
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(read(w, 'design-system.app-tokens.css'), 'new{}');
  } finally {
    w.cleanup();
  }
});

test('a named folder that lacks the file does not fall back to the one beside the board', () => {
  const { w, r } = bundleTemp(SHEET_LINK, { 'app/tokens.css': 'old{}' }, 'mock-files');
  try {
    assert.equal(r.status, 3, r.stderr);
    assert.match(r.stdout, /^missing canvas file: project\/app\/tokens\.css$/m);
    assert.deepEqual(fs.readdirSync(w.out).sort(), ['design-system.css', 'mock-board-desktop.html']);
  } finally {
    w.cleanup();
  }
});

test('a path that leaves the named folder is never read', () => {
  const { w, r } = bundleTemp('<link rel="stylesheet" href="../outside.css">', { '../outside.css': 'body{}', '../mock-files/keep.txt': 'k' }, 'mock-files');
  try {
    assert.equal(r.status, 3, r.stderr);
    assert.deepEqual(fs.readdirSync(w.out).sort(), ['design-system.css', 'mock-board-desktop.html']);
    assert.match(r.stdout, /^mock-board-desktop\.html: \.\.\/outside\.css$/m);
    assert.doesNotMatch(r.stdout, /missing canvas file/);
  } finally {
    w.cleanup();
  }
});

test('--files is wrong usage with --scan-only or without a folder', () => {
  const w = workspace();
  try {
    assert.equal(run('--scan-only', w.root, '--files', w.root).status, 2);
    assert.equal(run(STATIC, '--css', CSS, '--out', w.out, '--files').status, 2);
    assert.equal(fs.existsSync(w.out), false);
  } finally {
    w.cleanup();
  }
});

// ---- a canvas name in the file names ----

// A made-up canvas under `root`: its design system stylesheet, its canvas files and one board that links both. -> the arguments to bundle it
function mockCanvas(root, name) {
  const dir = path.join(root, name);
  const written = {
    'ds.css': `.${name}-ds{}`,
    'files/app/tokens.css': `.${name}-tokens{}`,
    [`${name}-desktop.dc.html`]: `<x-dc><helmet><link rel="stylesheet" href="/_blob/${name}hash"><link rel="stylesheet" href="app/tokens.css"></helmet></x-dc>`,
  };
  for (const [file, text] of Object.entries(written)) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), text);
  }
  return [path.join(dir, `${name}-desktop.dc.html`), '--css', path.join(dir, 'ds.css'), '--files', path.join(dir, 'files')];
}

test('two canvases bundled into one folder keep their own files, and each board links only those of its canvas', () => {
  const w = workspace();
  try {
    for (const name of ['mock-a', 'mock-b']) {
      const r = run(...mockCanvas(w.root, name), '--out', w.out, '--canvas', name);
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.ok(r.stdout.includes(`wrote 1 board and design-system.${name}.css to ${w.out}`), r.stdout);
    }
    assert.deepEqual(fs.readdirSync(w.out).sort(), ['design-system.mock-a.app-tokens.css', 'design-system.mock-a.css', 'design-system.mock-b.app-tokens.css', 'design-system.mock-b.css', 'mock-a-desktop.html', 'mock-b-desktop.html']);
    for (const name of ['mock-a', 'mock-b']) {
      assert.equal(read(w, `design-system.${name}.css`), `.${name}-ds{}`);
      assert.equal(read(w, `design-system.${name}.app-tokens.css`), `.${name}-tokens{}`);
      const links = [...read(w, `${name}-desktop.html`).matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
      assert.deepEqual(links, [`./design-system.${name}.css`, `./design-system.${name}.app-tokens.css`]);
    }
  } finally {
    w.cleanup();
  }
});

test('a canvas name that is not lowercase words joined by hyphens, or is missing, writes nothing and exits 2', () => {
  const w = workspace();
  try {
    for (const bad of [['Mock/A'], ['mock.a'], ['mock--a'], ['-mock'], [''], []]) {
      const r = run(STATIC, '--css', CSS, '--out', w.out, '--canvas', ...bad);
      assert.equal(r.status, 2, `${JSON.stringify(bad)}: ${r.stdout}${r.stderr}`);
    }
    assert.equal(run('--scan-only', w.root, '--canvas', 'mock-a').status, 2);
    const direct = bundleArtboards({ boards: [STATIC], css: CSS, out: w.out, canvasName: 'Mock/A' });
    assert.equal(direct.ok, false);
    assert.match(direct.errors.join(' '), /Mock\/A is not a canvas name/);
    assert.equal(fs.existsSync(w.out), false);
  } finally {
    w.cleanup();
  }
});

test('with no canvas name the files are named as before', () => {
  const w = workspace();
  try {
    const r = run(...mockCanvas(w.root, 'mock-a'), '--out', w.out);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.ok(r.stdout.includes(`wrote 1 board and design-system.css to ${w.out}`), r.stdout);
    assert.deepEqual(fs.readdirSync(w.out).sort(), ['design-system.app-tokens.css', 'design-system.css', 'mock-a-desktop.html']);
    assert.match(read(w, 'mock-a-desktop.html'), /href="\.\/design-system\.css"/);
  } finally {
    w.cleanup();
  }
});

test('a canvas file that would take the name of the stylesheet exits 1, names both and writes nothing', () => {
  for (const [extra, sheet] of [[[], 'design-system.css'], [['--canvas', 'mock-a'], 'design-system.mock-a.css']]) {
    const w = workspace();
    try {
      const board = path.join(w.root, 'mock-board-desktop.dc.html');
      fs.writeFileSync(board, '<x-dc><link rel="stylesheet" href="css"></x-dc>');
      fs.writeFileSync(path.join(w.root, 'css'), 'body{}');
      const r = run(board, '--css', CSS, '--out', w.out, ...extra);
      assert.equal(r.status, 1, r.stdout + r.stderr);
      assert.ok(r.stderr.includes(`The design system stylesheet and css would both be written as ${sheet}`), r.stderr);
      assert.equal(fs.existsSync(w.out), false);
    } finally {
      w.cleanup();
    }
  }
});
