// The page script on the made-up export: what the browser draws comes back as a tree. It needs playwright-cli and is skipped without it.

import test from 'node:test';
import assert from 'node:assert/strict';
import { nameSymbolFonts } from '../../skills/jois-figcraft-convert/convert/walk-fonts.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findTool, TOOL } from '../../skills/jois-story-plan/canvas-export/browser.mjs';
import { readScreens } from '../../skills/jois-figcraft-convert/convert/read-screens.mjs';
import { EXPORT_FIXTURE } from './helpers/canvas-export-zip.mjs';

const skip = findTool() ? false : `${TOOL} is not installed, so the page script is not tested`;

const all = (nodes) => nodes.flatMap((node) => [node, ...all(node.kids ?? [])]);
const words = (tree) => all(tree.nodes).filter((n) => n.kind === 'text').map((n) => n.lines.map((l) => l.text).join(' '));

test('the drawn tree holds the filled-in list, the component, the image and the links', { skip, timeout: 120000 }, async (t) => {
  const pictures = fs.mkdtempSync(path.join(os.tmpdir(), 'figcraft-walk-'));
  t.after(() => fs.rmSync(pictures, { recursive: true, force: true }));
  const screens = ['mock-home-desktop', 'mock-live-desktop', 'mock-cards-desktop'].map((name) => ({ path: `${name}.dc.html`, width: 1440, height: 900 }));
  const [home, live, cards] = await readScreens({ dir: EXPORT_FIXTURE, screens, pictures });

  assert.ok(fs.statSync(home.picture).size > 0);
  for (const text of ['Mock home', 'First mock item', 'Second mock item', 'Live screen']) assert.ok(words(home.tree).includes(text), text);
  const nodes = all(home.tree.nodes);
  assert.ok(nodes.some((n) => n.kind === 'svg' && n.name === 'mock'), 'the image');
  assert.equal(nodes.find((n) => n.link === 'mock-live-desktop.dc.html')?.lines[0].text, 'Live screen');
  assert.equal(nodes.filter((n) => n.name === 'bullet').length, 2);

  assert.ok(words(live.tree).includes('Save'), 'the component');
  assert.ok(all(live.tree.nodes).some((n) => n.kind === 'box' && n.paint?.border), 'the button is a box');
  assert.ok(words(cards.tree).includes('Mock card heading'), 'the imported screen');
});

test('the font of a symbol is asked for again until the browser has drawn it', async () => {
  const answers = [[], [], [{ familyName: 'Mock Symbol', glyphCount: 1 }]];
  const client = {
    send: async (method) => (method === 'DOM.getDocument' ? { root: { nodeId: 1 } } : method === 'DOM.querySelector' ? { nodeId: 2 } : method === 'CSS.getPlatformFontsForNode' ? { fonts: answers.shift() } : {}),
    detach: async () => {},
  };
  const page = { context: () => ({ newCDPSession: async () => client }), evaluate: async () => {} };
  const node = { symbol: true, css: 'sans-serif', style: { family: 'Mock Sans', weight: 400, size: 14 }, lines: [{ text: '▾' }] };
  await nameSymbolFonts(page, [node]);
  assert.equal(node.style.family, 'Mock Symbol');
});
