// What the export holds: its screens with their canvas page, place and size. canvas.json of a real canvas names pages and boards; an
// export without boards has its screens laid out in a row.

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

// -> [{ path, name, page, x, y, width, height }], in the canvas order. `chosen` names screens to keep; none keeps all.
export function screensOf(entries, chosen = []) {
  const canvas = canvasOf(entries);
  const pageName = (id) => {
    const pages = canvas.pages ?? [];
    return (pages.find((p) => p.id === id) ?? pages[0])?.name ?? 'Canvas';
  };
  let screens;
  if (canvas.boards) {
    const boards = new Map(Object.entries(canvas.boards).map(([name, board]) => [fileOf(name), board]));
    const order = [...new Set([...(canvas.order ?? []).map(fileOf), ...boards.keys()])].filter((file) => boards.has(file));
    screens = order.map((file) => {
      const { x = 0, y = 0, w, h, page } = boards.get(file);
      return { path: file, page: pageName(page), x, y, width: Math.round(w), height: Math.round(h) };
    });
  } else {
    const files = canvas.screens?.map(fileOf) ?? [...entries.keys()].filter((name) => SCREEN.test(name)).sort();
    let x = 0;
    screens = files.map((file) => {
      const size = entries.has(file) ? previewSize(entries.get(file)().toString('utf8')) : { width: 1440, height: 900 };
      const screen = { path: file, page: pageName(), x, y: 0, ...size };
      x += size.width + GAP;
      return screen;
    });
  }
  const short = screens.map((s) => path.posix.basename(stem(s.path)));
  screens = screens.map((s, i) => ({ ...s, name: short.indexOf(short[i]) === short.lastIndexOf(short[i]) ? short[i] : stem(s.path) }));

  const unknown = chosen.filter((name) => !screens.some((s) => s.name === name || stem(s.path) === name));
  if (unknown.length) throw new Unusable(`no screen of the export is called ${unknown.join(', ')}`);
  if (chosen.length) screens = screens.filter((s) => chosen.includes(s.name) || chosen.includes(stem(s.path)));
  if (!screens.length) throw new Unusable('the export holds no screen');
  return screens;
}
