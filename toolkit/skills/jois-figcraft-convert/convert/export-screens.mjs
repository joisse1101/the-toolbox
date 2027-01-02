// What the export holds: its canvas pages with their notes, and its screens with their page, place and size. canvas.json of a real canvas
// lists `pages`, `artboards` (the screens, in drawing order), `annotations` (titles and notes) and `launch` (the opening page); an export
// without artboards has its screens laid out in a row.

import fs from 'node:fs';
import path from 'node:path';
import { previewSize } from '../../jois-story-plan/canvas-export/screen-source.mjs';
import { RUNTIME_SCRIPT } from '../../jois-story-plan/canvas-export/choose-files.mjs';
import { readZip } from '../../jois-story-plan/canvas-export/zip.mjs';

export class Unusable extends Error {}

const SCREEN = /\.dc\.html$/i;
const GAP = 100;

export function openExport(zip) {
  let buffer;
  try {
    buffer = fs.readFileSync(zip);
  } catch (error) {
    throw new Unusable(`${zip} cannot be read: ${error.message}`);
  }
  const read = readZip(buffer);
  if (!read.ok) throw new Unusable(`${zip}: ${read.reason}`);
  if (!read.entries.has(RUNTIME_SCRIPT)) throw new Unusable(`${zip} is not an "Entire project" export: it holds no canvas runtime (${RUNTIME_SCRIPT}). Use Share > Export > Entire project.`);
  return { buffer, entries: read.entries };
}

// Only the entries whose path stays inside the folder are in the map.
export function unpack(entries, folder) {
  for (const [name, content] of entries) {
    const target = path.join(folder, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content());
  }
}

function canvasOf(entries) {
  try {
    return JSON.parse(entries.get('canvas.json')?.().toString('utf8') ?? '{}');
  } catch (error) {
    throw new Unusable(`canvas.json of the export cannot be read: ${error.message}`);
  }
}

const fileOf = (name) => (SCREEN.test(name) ? name : `${name}.dc.html`);
const stem = (file) => file.replace(SCREEN, '');

function inARow(entries, canvas) {
  const files = canvas.screens?.map(fileOf) ?? [...entries.keys()].filter((name) => SCREEN.test(name)).sort();
  let x = 0;
  return files.map((file) => {
    const size = entries.has(file) ? previewSize(entries.get(file)().toString('utf8')) : { width: 1440, height: 900 };
    const screen = { path: file, x, y: 0, ...size };
    x += size.width + GAP;
    return screen;
  });
}

const fromArtboards = (artboards) =>
  artboards.map(({ file, x = 0, y = 0, w, h, page }) => ({ path: fileOf(file), pageId: page, x, y, width: Math.round(w), height: Math.round(h) }));

// -> { screens: [{ path, name, page, x, y, width, height, unknownPage? }], pages: [{ id, name, notes: [{ x, y, width, text, title }] }],
// opening: the id of the page the file opens on }. `page` is the id of one of `pages`, which are in the canvas's order; a screen or a note
// whose page the canvas does not list is on a last page of its own. `chosen` names screens to keep, and then only their pages are.
export function layoutOf(entries, chosen = []) {
  const canvas = canvasOf(entries);
  const listed = (canvas.pages ?? []).map(({ id, name }) => ({ id, name: name || id, notes: [] }));
  const pages = listed.length ? listed : [{ id: 'canvas', name: 'Canvas', notes: [] }];
  const unknown = { id: 'unknown-page', name: 'Unknown page', notes: [] };
  // Something that names no page is on the first one.
  const pageOf = (id) => (id === undefined || !listed.length ? pages[0] : (pages.find((p) => p.id === id) ?? unknown));

  let screens = (canvas.artboards ? fromArtboards(canvas.artboards) : inARow(entries, canvas)).map(({ pageId, ...screen }) => {
    const page = pageOf(pageId);
    return { ...screen, page: page.id, ...(page === unknown ? { unknownPage: String(pageId) } : {}) };
  });
  for (const note of canvas.annotations ?? []) {
    if (!String(note.text ?? '').trim()) continue;
    const { x = 0, y = 0, w, maxW, text, kind, page } = note;
    pageOf(page).notes.push({ x, y, width: w, maxWidth: maxW, text: String(text), title: kind === 'title1' });
  }

  const short = screens.map((s) => path.posix.basename(stem(s.path)));
  screens = screens.map((s, i) => ({ ...s, name: short.indexOf(short[i]) === short.lastIndexOf(short[i]) ? short[i] : stem(s.path) }));
  const missing = chosen.filter((name) => !screens.some((s) => s.name === name || stem(s.path) === name));
  if (missing.length) throw new Unusable(`no screen of the export is called ${missing.join(', ')}`);
  if (chosen.length) screens = screens.filter((s) => chosen.includes(s.name) || chosen.includes(stem(s.path)));
  if (!screens.length) throw new Unusable('the export holds no screen');

  const holds = (p) => screens.some((s) => s.page === p.id);
  // With screens chosen only their pages are kept; the page for the unknown is there only when something is on it.
  const kept = [...pages, unknown].filter((p) => (chosen.length ? holds(p) : p !== unknown || p.notes.length > 0 || holds(p)));
  return { screens, pages: kept, opening: (kept.find((p) => p.id === canvas.launch?.page) ?? kept[0]).id };
}
