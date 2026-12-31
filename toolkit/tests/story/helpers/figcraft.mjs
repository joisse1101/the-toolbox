// What the converter tests share: whether the tools are there, the made-up export as a zip, a temp folder and the converted file read
// back as JSON.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findTool, TOOL } from '../../../skills/jois-story-plan/canvas-export/browser.mjs';
import { findFigcraft } from '../../../skills/jois-figcraft-convert/figcraft/cli.mjs';
import { readDocument, runScript } from '../../../skills/jois-figcraft-convert/convert/figcraft-run.mjs';
import { folderFiles, zipBytes } from './canvas-export-zip.mjs';

const SCREENS = fileURLToPath(new URL('../fixtures/figcraft-convert', import.meta.url));

export function tools() {
  let cli;
  try {
    cli = findFigcraft();
  } catch {
    return { skip: 'FigCraft is not installed, so the converter is not tested against it' };
  }
  return findTool() ? { cli, skip: false } : { skip: `${TOOL} is not installed, so the converter cannot read screens` };
}

// The made-up export with every screen: those of canvas-export and those of the converter.
export const exportFiles = () => ({ ...folderFiles(), ...folderFiles(SCREENS) });

export function workFolder(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'figcraft-convert-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const write = (name, files) => {
    fs.writeFileSync(path.join(root, name), zipBytes(files));
    return path.join(root, name);
  };
  return { root, write };
}

// -> { pages: [{ id, name, frames: [node], notes: [node] }], nodes, opening: the id of the page it opens on } of a .figcraft file.
export async function readFigcraft(cli, file) {
  const output = `${file}.read.json`;
  const [listed] = await runScript({ cli, work: path.dirname(file), commands: [{ command: 'page.list', params: {} }], input: file, output });
  const { nodes } = readDocument(output);
  const pages = Object.values(nodes)
    .filter((node) => node.type === 'page')
    .map((page) => {
      const layers = (page.children ?? []).map((id) => nodes[id]);
      // The titles and notes of the canvas are text layers beside the frames.
      return { id: page.id, name: page.name, frames: layers.filter((n) => n.type !== 'text'), notes: layers.filter((n) => n.type === 'text') };
    });
  return { pages, nodes, opening: listed.find((page) => page.current).id };
}
