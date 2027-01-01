// Opens each packed page in the headless browser and compares it with its picture. It is the check of the pack, called like the check
// of an export: -> [{ path, result: "complete" | "incomplete" | "not checked", problems, reason }].
//
// FigCraft and a browser do not draw alike: edges are smoothed differently, and a browser draws text with the fonts of the computer,
// which may lack a font that FigCraft brings with it (Inter). So texts and everything else are compared in two ways.
// - Texts, as the converter judges them: each is there with its words, on as many lines, and starts within TEXT_PX of its layer's
//   place (the edge or middle it is aligned to, and its top). The area of a text is then left out of the pixel comparison.
// - Everything else, pixel by pixel: a pixel differs when no pixel within NEAR_PX of its place in the other picture has each colour
//   channel within COLOUR of it. A page may have at most MOST_PIXELS such pixels.
// The limits were measured on FigCraft 0.21.0 with the headless shell, on a computer without Inter. Pages that match, with
// shadows, a gradient, rounded corners, a turned box, a drawing, images and wrapped texts, had at most 14 differing pixels at
// COLOUR 32 and NEAR_PX 2. A page that draws a 16 px star as a square, which FigCraft's page code does, had 175. No text of the
// matching pages was more than TEXT_PX out of place.

import fs from 'node:fs';
import path from 'node:path';
import { startServer } from '../../jois-story-plan/canvas-export/server.mjs';
import { openSession } from '../convert/sessions.mjs';

export const COLOUR = 32;
export const NEAR_PX = 2;
export const MOST_PIXELS = 60;
export const TEXT_PX = 3;
const PAD_PX = 3;
const LIMITS = { baseMs: 60000, perScreenMs: 15000 };
const NO_BROWSER = 'CANVAS_EXPORT_NO_BROWSER';
const BLANK = '/figcraft-pack-compare';

// Runs in the packed page. -> for each text element what it shows and where
function readTexts() {
  return [...document.querySelectorAll('p, ul, ol')].map((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const parts = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    const box = element.getBoundingClientRect();
    // Parts of one line, such as styled words, share its middle.
    const lines = [];
    for (const part of parts) {
      const middle = part.y + part.height / 2;
      if (!lines.some((at) => Math.abs(at - middle) < part.height / 2)) lines.push(middle);
    }
    return {
      text: element.innerText,
      box: { x: box.x + window.scrollX, y: box.y + window.scrollY, width: box.width, height: box.height },
      drawn: parts.map((r) => ({ x: r.x + window.scrollX, y: r.y + window.scrollY, width: r.width, height: r.height })),
      lines: lines.length,
    };
  });
}

// Runs in an empty page of the same origin. -> { count, box: where the differing pixels lie }
async function comparePixels({ picture, shot, width, height, masks, colour, near }) {
  const pixels = async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.fillStyle = '#FFFFFF';
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0);
    context.fillStyle = '#000000';
    for (const m of masks) context.fillRect(Math.floor(m.x), Math.floor(m.y), Math.ceil(m.width), Math.ceil(m.height));
    return context.getImageData(0, 0, width, height).data;
  };
  const [a, b] = [await pixels(picture), await pixels(shot)];
  const alike = (one, i, two, j) => Math.abs(one[i] - two[j]) <= colour && Math.abs(one[i + 1] - two[j + 1]) <= colour && Math.abs(one[i + 2] - two[j + 2]) <= colour;
  const found = (one, two, x, y) => {
    const i = (y * width + x) * 4;
    if (alike(one, i, two, i)) return true;
    for (let v = Math.max(0, y - near); v <= Math.min(height - 1, y + near); v++) {
      for (let u = Math.max(0, x - near); u <= Math.min(width - 1, x + near); u++) if (alike(one, i, two, (v * width + u) * 4)) return true;
    }
    return false;
  };
  let count = 0;
  let [left, top, right, bottom] = [width, height, 0, 0];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (found(a, b, x, y) && found(b, a, x, y)) continue;
      count++;
      [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
    }
  }
  return { count, box: count ? { x: left, y: top, width: right - left + 1, height: bottom - top + 1 } : null };
}

// Runs in the browser tool: one call for all screens, because each call of the tool takes seconds to start.
const script = (origin, screens) => `async (page) => {
  const screens = ${JSON.stringify(screens)};
  const found = [];
  for (const screen of screens) {
    try {
      await page.setViewportSize({ width: Math.max(1, Math.ceil(screen.width)), height: Math.max(1, Math.ceil(screen.height)) });
      await page.goto(${JSON.stringify(origin)} + screen.url, { timeout: 15000, waitUntil: 'load' });
      await page.evaluate(() => Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 3000))]));
      const shot = 'data:image/png;base64,' + (await page.screenshot({ scale: 'css', animations: 'disabled', caret: 'hide' })).toString('base64');
      const texts = await page.evaluate(${readTexts});
      const masks = [...screen.masks, ...texts.flatMap((t) => t.drawn)].map((m) => ({ x: m.x - ${PAD_PX}, y: m.y - ${PAD_PX}, width: m.width + ${2 * PAD_PX}, height: m.height + ${2 * PAD_PX} }));
      await page.goto(${JSON.stringify(origin + BLANK)});
      const pixels = await page.evaluate(${comparePixels}, { picture: screen.picture, shot, width: Math.max(1, Math.round(screen.width)), height: Math.max(1, Math.round(screen.height)), masks, colour: ${COLOUR}, near: ${NEAR_PX} });
      found.push({ texts, pixels });
    } catch (error) {
      found.push({ error: String(error.message).split('\\n')[0] });
    }
  }
  return found;
}`;

const words = (text) => text.split(/\s+/).filter(Boolean).join(' ').toLowerCase();
const shortened = (text) => `"${words(text).slice(0, 40)}"`;
const anchor = (box, align) => (align === 'right' ? box.x + box.width : align === 'center' ? box.x + box.width / 2 : box.x);

// -> the sentences about what the page shows differently from the layers and the picture.
export function differences(expected, { texts, pixels }) {
  const problems = [];
  if (texts.length !== expected.texts.length) {
    const shown = words(texts.map((t) => t.text).join(' '));
    for (const { text } of expected.texts) if (!shown.includes(words(text))) problems.push(`the page does not show the text ${shortened(text)}`);
    problems.push(`the page has ${texts.length} texts and the screen ${expected.texts.length}`);
  } else {
    expected.texts.forEach((layer, i) => {
      const { text, box, lines } = texts[i];
      if (words(text) !== words(layer.text)) return problems.push(`the page does not show the text ${shortened(layer.text)}`);
      if (!words(text) || layer.turned) return;
      if (lines !== layer.lines) problems.push(`the text ${shortened(text)} is on ${lines} lines on the page and on ${layer.lines} in the picture`);
      const off = Math.max(Math.abs(anchor(box, layer.align) - anchor(layer, layer.align)), Math.abs(box.y - layer.y));
      if (off > TEXT_PX) problems.push(`the text ${shortened(text)} is ${Math.round(off)} px out of place on the page`);
    });
  }
  if (pixels.count > MOST_PIXELS) {
    const { x, y, width, height } = pixels.box;
    problems.push(`the page looks different from the picture: ${pixels.count} pixels differ, between x ${x} to ${x + width} and y ${y} to ${y + height}`);
  }
  return problems;
}

const uncheckedAll = (screens, reason) => screens.map(({ path: screenPath }) => ({ path: screenPath, result: 'not checked', reason }));

// `screens` is [{ path, width, height, texts }], `dir` the folder that holds the pages and pictures.
export async function comparePages({ dir, screens }) {
  if (process.env[NO_BROWSER]) return uncheckedAll(screens, `the browser check is switched off by ${NO_BROWSER}`);
  const url = (name) => `/${encodeURIComponent(name)}`;
  const listed = screens.map(({ path: screenPath, width, height, texts }) => ({
    url: url(screenPath),
    picture: url(screenPath.replace(/\.html$/, '.png')),
    width,
    height,
    masks: texts.filter((t) => words(t.text)).map(({ x, y, width: w, height: h }) => ({ x, y, width: w, height: h })),
  }));
  let server;
  let session;
  try {
    server = await startServer({ dir, pagePath: BLANK, page: '<!DOCTYPE html><title>compare</title>', collector: '' });
    session = await openSession();
    const file = path.join(session.cwd, 'compare.js');
    fs.writeFileSync(file, script(server.origin, listed));
    const found = await session.runCode(file, AbortSignal.timeout(LIMITS.baseMs + LIMITS.perScreenMs * screens.length));
    return screens.map((screen, i) => {
      const entry = found[i];
      if (!entry || entry.error) return { path: screen.path, result: 'not checked', reason: `the page could not be compared: ${entry?.error ?? 'no result'}` };
      const problems = differences(screen, entry);
      return problems.length ? { path: screen.path, result: 'incomplete', problems } : { path: screen.path, result: 'complete' };
    });
  } catch (error) {
    return uncheckedAll(screens, `the page could not be compared: ${error.message}`);
  } finally {
    await session?.close();
    await server?.close();
  }
}
