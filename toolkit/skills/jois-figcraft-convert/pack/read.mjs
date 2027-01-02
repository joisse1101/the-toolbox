// Reads the named screens with figcraft-cli, from a copy of the file, so that the original is never written: the whole document, then
// for each screen the page code, the layers with their values and a picture, then the images the visible layers use.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { stemOf } from '../../jois-story-plan/canvas-export/choose-files.mjs';
import { readDocument, runScript } from '../convert/figcraft-run.mjs';
import { imageFile, withoutMetadata } from './images.mjs';

const DEPTH = 64;
const MOST_LAYERS = 20000;

export async function withCopy(file, use) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'figcraft-pack-'));
  try {
    const copy = path.join(work, 'copy.figcraft');
    fs.copyFileSync(file, copy);
    return await use(copy, work);
  } catch (error) {
    // The message of FigCraft names the copy, which the user does not know.
    error.message = error.message.replaceAll(work + path.sep, '').replaceAll('copy.figcraft', path.basename(file));
    throw error;
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

// The frames of the canvas pages: those that lie on a page, or in a section on a page.
function framesOf(doc) {
  const found = [];
  const visit = (id, page) => {
    const node = doc.nodes[id];
    if (node.type === 'section') for (const child of node.children ?? []) visit(child, page);
    else if (node.type === 'frame') found.push({ id: node.id, name: node.name, page, hidden: node.visible === false });
  };
  for (const pageId of doc.pages) for (const id of doc.nodes[pageId].children ?? []) visit(id, doc.nodes[pageId].name);
  return found;
}

// Sorts the wanted names into the frames to pack, by stem, and the sentences about the others.
export function chooseFrames(frames, wanted) {
  const chosen = new Map();
  const lines = [];
  for (const name of wanted) {
    const stem = stemOf(name);
    // Windows does not tell file names apart by their case.
    const found = frames.filter((frame) => stemOf(frame.name).toLowerCase() === stem.toLowerCase());
    const shown = found.filter((frame) => !frame.hidden);
    if (!found.length) lines.push(`missing screen: ${name} is not in the file; check the name of the frame in FigCraft`);
    else if (!shown.length) lines.push(`missing screen: ${name} is hidden in the file; show the frame in FigCraft`);
    else if (shown.length > 1) lines.push(`missing screen: ${name} fits more than one frame (${shown.map((f) => `${f.name} on the page ${f.page}`).join(', ')}); rename one in FigCraft`);
    // The record of the pack has this name.
    else if (stem.toLowerCase() === 'pack') lines.push(`refused ${name}: a pack keeps its record under that name; rename the frame in FigCraft`);
    else chosen.set(shown[0].id, { ...shown[0], stem: stemOf(shown[0].name) });
  }
  return { frames: [...chosen.values()], lines };
}

export const isShown = (node) => node.explicit?.visible !== false;

// The layers that show, in the order the page code has them.
export function shownLayers(node) {
  return isShown(node) ? [node, ...(node.children ?? []).flatMap(shownLayers)] : [];
}

// The picture paints of a layer, the top one first, which is the order the page code names them in.
export const imagePaints = (node) =>
  (node.explicit?.fills ?? []).filter((paint) => paint.type === 'image' && paint.visible !== false).reverse();

export async function readScreens({ cli, copy, work, wanted }) {
  const output = path.join(work, 'document.json');
  await runScript({ cli, work, commands: [{ command: 'page.list', params: {} }], input: copy, output });
  const doc = readDocument(output);
  const { frames, lines } = chooseFrames(framesOf(doc), wanted);
  if (!frames.length) return { screens: [], lines };

  const commands = frames.flatMap(({ id }, i) => [
    { command: 'inspect.code', params: { id, language: 'html' } },
    { command: 'inspect.designContext', params: { ids: [id], depth: DEPTH, maxNodes: MOST_LAYERS } },
    { command: 'file.export', params: { ids: [id], format: 'png', includeBoundingBox: true, path: path.join(work, `${i}.png`) } },
  ]);
  const results = await runScript({ cli, work, commands, input: copy });
  const screens = frames.map((frame, i) => {
    const [{ code }, context] = results.slice(i * 3, i * 3 + 2);
    return { ...frame, doc, code, context, root: context.nodes[0], picture: withoutMetadata(fs.readFileSync(path.join(work, `${i}.png`))) };
  });

  const keys = [...new Set(screens.flatMap((s) => shownLayers(s.root).flatMap((node) => imagePaints(node).map((paint) => paint.image))))];
  const held = new Set((doc.imageIndex ?? []).map((image) => image.hash));
  const known = keys.filter((key) => held.has(key));
  const data = known.length ? await runScript({ cli, work, commands: known.map((image) => ({ command: 'image.data', params: { image } })), input: copy }) : [];
  const images = new Map(known.map((key, i) => [key, imageFile(Buffer.from(data[i].data, 'base64'), data[i].format)]));
  for (const screen of screens) {
    const used = shownLayers(screen.root).flatMap((node) => imagePaints(node).map((paint) => images.get(paint.image))).filter(Boolean);
    screen.images = { names: new Map([...images].map(([key, file]) => [key, file.name])), files: used.map((file) => [file.name, file.bytes]) };
  }
  return { screens, lines };
}
