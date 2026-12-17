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

test('a sibling board link and a same-page anchor are not hits; a mailto and another site are', () => {
  const f = makeScanFolder({
    'a.html': '<a href="#top">up</a><a href="b.html">b</a><a href="./b.html#x">b</a><img src="./logo.png"><a href="mailto:alice@example.com">m</a><a href="https://example.com/p">e</a>',
    'logo.png': 'x',
    'sub/c.html': '<link rel="stylesheet" href="https://claude.ai/mock-path/s.css">',
  });
  try {
    const r = run('--scan-only', f.dir);
    assert.equal(r.status, 3, r.stderr);
    assert.match(r.stdout, /^a\.html: mailto:alice@example\.com$/m);
    assert.match(r.stdout, /^a\.html: https:\/\/example\.com\/p$/m);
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
    ].join('\r\n'),
    'logo.png': 'x',
    'local.css': 'x',
  });
  try {
    const r = run('--scan-only', f.dir);
    assert.equal(r.status, 3, r.stderr);
    const lines = r.stdout.split(/\r?\n/).filter((l) => l.startsWith('a.html: '));
    assert.deepEqual([...lines].sort(), [
      'a.html: mailto:bob@example.com',
      'a.html: https://example.com/unquoted',
      'a.html: javascript:void(0)',
      'a.html: //example.com/x',
      'a.html: https://example.com/big.png',
      'a.html: https://example.com/a.css',
    ].sort());
    assert.doesNotMatch(r.stdout, /data:|logo\.png|local\.css|\r/);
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
    'a.html': `<a href="https://example.com/p?x=1&amp;y=2">1</a><a href="https://example.com/p?x=1&y=2">2</a><a href='https://example.com/p?x=1&y=2'>3</a><a href="${long}">4</a>`,
  });
  try {
    const r = run('--scan-only', f.dir);
    assert.equal(r.status, 3, r.stderr);
    assert.equal(r.stdout.split('\n').filter((l) => l.startsWith('a.html: https://example.com/p?x=1&y=2')).length, 1);
    const cut = r.stdout.split('\n').find((l) => l.includes('aaaa'));
    assert.equal(cut, `a.html: ${long.slice(0, 79)}…`);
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
