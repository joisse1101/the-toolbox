// Opens screens of an unpacked export in the browser and returns for each its drawn tree and a picture of it, at one device pixel per
// CSS pixel. The server and the browser session are those of canvas-export, so no outside address is reached.

import fs from 'node:fs';
import path from 'node:path';
import { openSession } from '../../jois-story-plan/canvas-export/browser.mjs';
import { startServer } from '../../jois-story-plan/canvas-export/server.mjs';
import { nameSymbolFonts } from './walk-fonts.mjs';
import { walkScript } from './walk-page.mjs';

export const LIMITS = { baseMs: 40000, perScreenMs: 12000 };
const AT_ONCE = 3;

// Runs in the browser tool, not in the page: one call reads every screen, because each call of the tool takes seconds to start.
const script = (origin, screens, options) => `async (page) => {
  const walk = ${walkScript(options)};
  const nameSymbolFonts = ${nameSymbolFonts};
  const screens = ${JSON.stringify(screens)};
  const found = [];
  let next = 0;
  // Most of the time of a screen is the wait for it to settle, so a few are read side by side, each in a page of its own.
  const worker = async (page) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    while (next < screens.length) {
      const i = next++;
      const screen = screens[i];
      try {
        await page.setViewportSize({ width: screen.width, height: screen.height });
        // A page that does not load in time is asked for once more, with longer to wait.
        const open = (ms) => page.goto(${JSON.stringify(origin)} + screen.url, { timeout: ms, waitUntil: 'domcontentloaded' });
        await open(10000).catch(() => open(30000));
        await page.waitForLoadState('load', { timeout: 8000 }).catch(() => {});
        await page.evaluate(() => Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 3000))]));
        // Waits until what is drawn stops changing, because the screen's own script fills it after it has loaded.
        let last, since = Date.now();
        for (const deadline = Date.now() + 8000; Date.now() < deadline; await page.waitForTimeout(100)) {
          const now = await page.evaluate(() => document.body.innerHTML.length + ':' + document.body.innerText);
          if (now !== last) [last, since] = [now, Date.now()];
          if (Date.now() - since >= (now.includes('{{') ? 2000 : 500)) break;
        }
        let picture = i + '.png';
        try {
          await page.screenshot({ path: picture, scale: 'css', animations: 'disabled', caret: 'hide', timeout: 8000 });
        } catch (error) {
          picture = null;
        }
        const tree = await page.evaluate(walk);
        await nameSymbolFonts(page, tree.nodes);
        found[i] = { tree, picture };
      } catch (error) {
        found[i] = { error: String(error.message).split('\\n')[0] };
      }
    }
  };
  const others = [];
  while (others.length < Math.min(${AT_ONCE}, screens.length) - 1) others.push(await page.context().newPage());
  await Promise.all([page, ...others].map(worker));
  for (const other of others) await other.close();
  return found;
}`;

// The path in the export of a file the page named, or null for one that is not from the export.
function exportPath(src, origin) {
  if (!src.startsWith(`${origin}/`)) return null;
  try {
    return decodeURIComponent(new URL(src).pathname.slice(1));
  } catch {
    return null;
  }
}

// Puts the bytes of each picture into its node. An SVG file becomes a drawing, so that it stays editable.
export function loadImages(nodes, dir, origin, dropped) {
  const load = (src) => {
    const data = /^data:([^;,]*)(;base64)?,([\s\S]*)$/.exec(src);
    if (data) return { type: data[1], bytes: data[2] ? Buffer.from(data[3], 'base64') : Buffer.from(decodeURIComponent(data[3])) };
    const name = exportPath(src, origin);
    const file = name && path.resolve(dir, name);
    if (!file || path.relative(dir, file).startsWith('..') || !fs.existsSync(file)) return null;
    return { type: /\.svg$/i.test(file) ? 'image/svg+xml' : 'image/other', bytes: fs.readFileSync(file) };
  };
  return nodes.flatMap((node) => {
    if (node.kids) node.kids = loadImages(node.kids, dir, origin, dropped);
    const src = node.kind === 'image' ? node.src : node.paint?.image?.src;
    if (!src) return [node];
    const found = load(src);
    // FigCraft reads no AVIF, and says so only by failing the whole batch.
    if (!found || /avif|x-icon/.test(found.type) || /\.(avif|ico)$/i.test(src)) {
      dropped.push('image that could not be read');
      if (node.kind === 'image') return [];
      delete node.paint.image;
      return [node];
    }
    const svg = found.type.startsWith('image/svg');
    if (node.kind !== 'image') {
      if (svg) {
        dropped.push('SVG background');
        delete node.paint.image;
      } else node.paint.image.data = found.bytes.toString('base64');
      return [node];
    }
    const box = { ...node };
    for (const key of ['kind', 'src', 'fit', 'radius']) delete box[key];
    if (svg) return [{ ...box, kind: 'svg', markup: sized(found.bytes.toString('utf8'), box.w, box.h), texts: [] }];
    return [{ ...node, src: undefined, data: found.bytes.toString('base64') }];
  });
}

// The drawing at the size the screen shows it.
function sized(markup, width, height) {
  return markup.replace(/<svg\b[^>]*>/, (tag) => {
    const [, w] = /\swidth="([\d.]+)/.exec(tag) ?? [];
    const [, h] = /\sheight="([\d.]+)/.exec(tag) ?? [];
    const bare = tag.replace(/\s(width|height)="[^"]*"/g, '');
    const viewBox = /viewBox=/.test(bare) || !w || !h ? '' : ` viewBox="0 0 ${w} ${h}"`;
    return bare.replace('<svg', `<svg width="${width}" height="${height}"${viewBox}`);
  });
}

async function read({ session, origin, root, screens, pictures, options, limits }) {
  const { cwd, runCode } = session;
  const listed = screens.map((s) => ({ url: `/${s.path.split('/').map(encodeURIComponent).join('/')}`, width: Math.round(s.width), height: Math.round(s.height) }));
  const file = path.join(cwd, 'read.js');
  fs.writeFileSync(file, script(origin, listed, options));
  const found = await runCode(file, AbortSignal.timeout(limits.baseMs + limits.perScreenMs * screens.length));
  return found.map((entry, i) => {
    if (entry.error) return entry;
    const { origin: served, ...tree } = entry.tree;
    tree.nodes = loadImages(tree.nodes, root, served, tree.dropped);
    let picture = null;
    if (entry.picture) {
      fs.mkdirSync(pictures, { recursive: true });
      picture = path.join(pictures, `${path.basename(screens[i].path, '.dc.html')}-${i}.png`);
      fs.copyFileSync(path.join(cwd, entry.picture), picture);
    }
    return { tree, picture };
  });
}

// Calls `use` with a function that reads screens of the export unpacked in `dir`: (screens [{ path, width, height }], pictures folder)
// -> [{ tree, picture } | { error }], in their order; `options` are those of the walk (see walkScript). One browser serves all the calls; after a failed one the next starts another.
export async function withReader(dir, use, limits = LIMITS) {
  const root = path.resolve(dir);
  const server = await startServer({ dir: root, pagePath: '/fc-none', page: '', collector: '' });
  let session;
  const reader = async (screens, pictures, options) => {
    session ??= await openSession();
    try {
      return await read({ session, origin: server.origin, root, screens, pictures, options, limits });
    } catch (error) {
      await session.close();
      session = undefined;
      throw error;
    }
  };
  try {
    return await use(reader);
  } finally {
    await session?.close();
    await server.close();
  }
}

export const readScreens = ({ dir, screens, pictures }) => withReader(dir, (reader) => reader(screens, pictures));
