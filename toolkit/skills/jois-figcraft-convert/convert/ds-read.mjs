// Opens each component preview of a design system in the browser, with the styles and scripts that claude.ai adds to it, and returns
// its examples with their drawn trees and pictures.

import fs from 'node:fs';
import path from 'node:path';
import { nameSymbolFonts } from './walk-fonts.mjs';
import { openSession } from '../../jois-story-plan/canvas-export/browser.mjs';
import { startServer } from '../../jois-story-plan/canvas-export/server.mjs';
import { splitScript, walkExamplesScript } from './ds-preview-page.mjs';
import { loadImages } from './read-screens.mjs';

const BUNDLE = 'components/bundle.js';
export const REACT = ['_runtime/react.js', '_runtime/react-dom.js'];
const LIMITS = { baseMs: 40000, perPreviewMs: 20000 };

const needsReact = (system, html) => system.files.has(BUNDLE) && /\bReact(DOM)?\b/.test(html);

// The preview with what claude.ai adds to it, before its own styles and scripts.
function complete(system, html, react) {
  const styles = ['tokens.css', 'components/bundle.css'].filter((name) => system.files.has(name));
  const scripts = system.files.has(BUNDLE) ? [...(react ? REACT : []), BUNDLE] : [];
  const added = styles.map((name) => `<link rel="stylesheet" href="/${name}">`).join('') + scripts.map((name) => `<script src="/${name}"></script>`).join('');
  const at = /<head(?=[\s>])[^>]*>/i.exec(html) ?? /<!doctype[^>]*>/i.exec(html);
  const end = at ? at.index + at[0].length : 0;
  return `${html.slice(0, end)}<meta charset="utf-8">${added}${html.slice(end)}`;
}

const script = (origin, previews, colours, families, walk) => `async (page) => {
  const found = [];
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error.message).split('\\n')[0]));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const nameSymbolFonts = ${nameSymbolFonts};
  const walkExamples = ${walkExamplesScript()};
  const previews = ${JSON.stringify(previews.map((p) => ({ url: p.url })))};
  const splits = [${previews.map((p) => p.split).join(',\n')}];
  for (let i = 0; i < previews.length; i++) {
    errors.length = 0;
    try {
      await page.setViewportSize({ width: 1200, height: 900 });
      await page.goto(${JSON.stringify(origin)} + previews[i].url, { timeout: 8000 });
      await page.evaluate(() => Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 3000))]));
      let last, since = Date.now();
      for (const deadline = Date.now() + 8000; Date.now() < deadline; await page.waitForTimeout(100)) {
        const now = await page.evaluate(() => document.body.innerHTML);
        if (now !== last) [last, since] = [now, Date.now()];
        if (Date.now() - since >= 400) break;
      }
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      if (height > 900) await page.setViewportSize({ width: 1200, height: Math.min(height, 6000) });
      const split = await page.evaluate(splits[i]);
      const pictures = [];
      for (const [n, { box }] of split.examples.entries()) {
        const picture = 'p' + i + '-' + n + '.png';
        try {
          await page.screenshot({ path: picture, clip: { x: box.x, y: box.y, width: box.w, height: box.h }, scale: 'css', animations: 'disabled', caret: 'hide', timeout: 8000 });
          pictures.push(picture);
        } catch (error) {
          pictures.push(null);
        }
      }
      const walked = await page.evaluate(walkExamples, { colours: ${JSON.stringify(colours)}, families: ${JSON.stringify(families)}, ...${JSON.stringify(walk)}, boxes: split.examples.map((e) => e.box) });
      await nameSymbolFonts(page, walked.trees);
      found[i] = { ...split, ...walked, pictures, errors: [...errors] };
    } catch (error) {
      found[i] = { error: errors[0] ?? String(error.message).split('\\n')[0] };
    }
  }
  return found;
}`;

// -> { previews: { <component>: { whole, examples: [{ tree, picture, ...description }], background, missing, dropped } | { error } },
// fonts: [the family drawn for each list of `families`], drawn: { <colour token>: its value in the first preview } }. `runtime` is Map<path, () => Buffer> that may hold React, `work` a folder.
export async function readPreviews({ system, runtime, work, colours, families, walk = {} }) {
  const site = path.join(work, 'ds-site');
  const write = (name, content) => {
    fs.mkdirSync(path.dirname(path.join(site, name)), { recursive: true });
    fs.writeFileSync(path.join(site, name), content);
  };
  for (const [name, content] of system.files) write(name, content());
  const from = [system.files, runtime ?? new Map()];
  const react = REACT.every((name) => from.some((files) => files.has(name)));
  if (react) for (const name of REACT) write(name, from.find((files) => files.has(name)).get(name)());

  const previews = {};
  const wanted = [];
  for (const component of system.components) {
    if (!component.preview) {
      previews[component.name] = { error: 'it has no preview' };
      continue;
    }
    const html = system.files.get(component.preview)().toString('utf8');
    if (needsReact(system, html) && !react) {
      previews[component.name] = { error: `its preview needs React, which comes from the canvas export (${REACT[0]}); give the export's zip too` };
      continue;
    }
    write(component.preview, complete(system, html, react));
    const url = `/${component.preview.split('/').map(encodeURIComponent).join('/')}`;
    wanted.push({ name: component.name, url, split: splitScript(system.namespace, component.name) });
  }
  // The fonts are resolved by the browser too, also when no component has a preview to open.
  if (!wanted.length) write('blank.html', '<!doctype html><body>');
  const opened = wanted.length ? wanted : [{ name: null, url: '/blank.html', split: splitScript(null, null) }];

  const server = await startServer({ dir: site, pagePath: '/fc-none', page: '', collector: '' });
  let session;
  try {
    session = await openSession();
    const file = path.join(session.cwd, 'previews.js');
    fs.writeFileSync(file, script(server.origin, opened, colours, families, walk));
    const found = await session.runCode(file, AbortSignal.timeout(LIMITS.baseMs + LIMITS.perPreviewMs * opened.length));
    const { fonts, drawn } = found.find((f) => f.fonts) ?? {};
    found.forEach((entry, i) => {
      const { name } = opened[i];
      if (name === null) return;
      if (entry.error) previews[name] = { error: entry.error };
      else if (!entry.examples.length) previews[name] = { error: entry.errors[0] ?? 'its preview shows nothing' };
      else previews[name] = { ...entry, examples: examplesOf(entry, i, { session, site, work }) };
    });
    return { previews, fonts, drawn };
  } finally {
    await session?.close();
    await server.close();
  }
}

// Each example with its tree moved to 0, 0, its pictures loaded and its browser picture kept.
function examplesOf(entry, i, { session, site, work }) {
  return entry.examples.map(({ box, ...description }, n) => {
    const tree = entry.trees[n];
    move(tree, box.x, box.y);
    [tree.kids] = [loadImages(tree.kids, site, entry.origin, entry.dropped)];
    let picture = null;
    if (entry.pictures[n]) {
      fs.mkdirSync(path.join(work, 'ds-pictures'), { recursive: true });
      picture = path.join(work, 'ds-pictures', `${i}-${n}.png`);
      fs.copyFileSync(path.join(session.cwd, entry.pictures[n]), picture);
    }
    return { ...description, tree, picture };
  });
}

function move(node, x, y) {
  node.x -= x;
  node.y -= y;
  if (node.kind === 'text') {
    node.limit -= x;
    for (const line of node.lines) line.x -= x;
  }
  for (const kid of node.kids ?? []) move(kid, x, y);
}
