// The real browser check, on the made-up export and on broken copies of its screens. It needs playwright-cli and is skipped without it.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkScreens } from '../../skills/jois-story-plan/canvas-export/check.mjs';
import { findTool, playwrightBrowser, TOOL } from '../../skills/jois-story-plan/canvas-export/browser.mjs';
import { EXPORT_FIXTURE, folderFiles } from './helpers/canvas-export-zip.mjs';

const tool = findTool();
const skip = tool ? false : `${TOOL} is not installed, so the real browser check is not tested`;

// The sessions of the check that are open, whichever folder opened them.
const openSessions = () => execFileSync(tool.command, [...tool.args, 'list', '--all'], { encoding: 'utf8' }).match(/\bcc-[0-9a-f]{8}\b/g) ?? [];

const screen = (body, { head = '', props = '{}', script = '' } = {}) => `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<script src="./_runtime/react.js"></script>
<script src="./_runtime/react-dom.js"></script>
<script src="./_runtime/support.js"></script>
${head}
</head>
<body>
<x-dc>
<helmet></helmet>
${body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='${props}'>
class Component extends DCLogic {}
</script>
${script}
</body>
</html>
`;

const BUNDLE = '<script src="ds/mock/components/bundle.js"></script>';

// One made-up screen for each case, and the problems the check must report for it.
const CASES = {
  // The fixtures as they are.
  'mock-home-desktop': { problems: [] },
  'mock-live-desktop': { problems: [] },
  'mock-cards-desktop': { problems: [] },
  'mock-nobundle': { html: screen('<h1>Mock</h1><x-import component-from-global-scope="Mock.Button">Save</x-import>'), problems: ['the component Mock.Button is not defined'] },
  'mock-hole': { html: screen('<p>{{ i.label }}</p><p>{{ i.label }}</p>'), problems: ['shows the unfilled value {{ i.label }}'] },
  'mock-mobile': { html: screen('<p>Mock mobile</p>', { head: BUNDLE, props: '{"$preview":{"width":390,"height":844}}', script: "<script>if (window.innerWidth !== 390) throw new Error('mock width ' + window.innerWidth);</script>" }), problems: [] },
  'mock-font': {
    html: screen('<p>Mock font</p>', {
      head: '<link rel="stylesheet" href="https://fonts.example.com/css?family=Mock"><style>@font-face { font-family: Mock; src: url("https://fonts.example.com/mock.woff2"); } p { font-family: Mock; }</style>',
      script: "<script>fetch('https://fonts.example.com/mock.json'); document.fonts.load('12px Mock');</script>",
    }),
    problems: [],
  },
  'mock-error': { html: screen('<p>Mock error</p>', { script: "<script>throw new Error('mock failure');</script>" }), problems: [/^script error: .*mock failure \(mock-error\.dc\.html line \d+\)$/] },
  'mock-files': { html: screen('<p>Mock files</p><img src="img/mock-none.png" alt=""><div class="mock-back">x</div>', { head: '<style>.mock-back { background: url("img/mock-gone.png"); }</style><link rel="stylesheet" href="app/mock-none.css">' }), problems: ['the file app/mock-none.css is missing', 'the file img/mock-gone.png is missing', 'the file img/mock-none.png is missing'] },
  'mock-empty': { html: screen('<div style="min-height: 400px"></div>'), problems: ['the screen shows nothing'] },
  'mock-picture': { html: screen('<img src="img/mock-logo.svg" alt="">'), problems: [] },
};

test('the real check reports each screen, and leaves no browser session open', { skip, timeout: 180000 }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canvas-check-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const files = folderFiles();
  for (const [name, { html }] of Object.entries(CASES)) if (html) files[`${name}.dc.html`] = html;
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), content);
  }
  const screens = Object.keys(CASES).map((name) => ({ screen: name, path: `${name}.dc.html` }));
  const found = await checkScreens({ dir, screens });
  for (const [name, { problems }] of Object.entries(CASES)) {
    await t.test(name, () => {
      const entry = found.find((f) => f.path === `${name}.dc.html`);
      assert.equal(entry.result, problems.length ? 'incomplete' : 'complete', JSON.stringify(entry));
      const said = [...(entry.problems ?? [])].sort();
      assert.equal(said.length, problems.length, JSON.stringify(said));
      problems.forEach((expected, i) => (expected instanceof RegExp ? assert.match(said[i], expected) : assert.equal(said[i], expected)));
    });
  }
  assert.deepEqual(openSessions(), []);
});

// The folders the browser call makes for the tool to work in.
const workFolders = () => fs.readdirSync(os.tmpdir()).filter((name) => /^canvas-check-[A-Za-z0-9]{6}$/.test(name));

// Stopped while the browser is still starting, and stopped while the result is awaited.
test('a browser call that is stopped closes its session and removes its folder', { skip, timeout: 240000 }, async () => {
  const before = workFolders();
  // The page never settles the promise the check reads.
  const browser = (url, options) => playwrightBrowser('data:text/html,<script>window.canvasCheckDone = new Promise(() => {})</script>', options);
  const screens = [{ screen: 'mock-home-desktop', path: 'mock-home-desktop.dc.html' }];
  for (const baseMs of [500, 12000]) {
    const [entry] = await checkScreens({ dir: EXPORT_FIXTURE, screens, browser, limits: { baseMs, perScreenMs: 0, graceMs: 100000 } });
    assert.equal(entry.result, 'not checked');
    assert.match(entry.reason, /no result within/);
    assert.deepEqual(openSessions(), [], `${baseMs} ms`);
  }
  assert.deepEqual(workFolders().filter((name) => !before.includes(name)), []);
});
