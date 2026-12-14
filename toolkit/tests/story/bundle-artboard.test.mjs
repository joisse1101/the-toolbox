// bundle-artboard.mjs makes a saved artboard open on its own: stylesheet link, filled holes, rewritten links, no canvas script.
// The boards under fixtures/boards/ are made-up mock content.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { bundleArtboards } from '../../skills/jois-story-plan/bundle-artboard.mjs';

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
    assert.deepEqual(r.boards[0], { file: STATIC, stem: 'mock-settings-desktop', unfilled: [], scripted: false });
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
    assert.deepEqual(fs.readdirSync(BOARDS).sort(), ['mock-design-system.css', 'mock-logic-desktop.dc.html', 'mock-settings-desktop.dc.html']);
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
