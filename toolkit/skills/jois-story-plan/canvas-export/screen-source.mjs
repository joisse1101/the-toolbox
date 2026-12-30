// What the check needs to know of a screen before the browser opens it, read from its source: the size of its preview and the names of
// the components it mounts.

import fs from 'node:fs';
import path from 'node:path';
import { htmlReferences } from './references.mjs';

const SIZE = { width: 1440, height: 900 };
const PROPS = /<script(?=[\s>])[^>]*type\s*=\s*["']text\/x-dc["'][^>]*>/i;
const PROPS_VALUE = /\sdata-props\s*=\s*(?:"([^"]*)"|'([^']*)')/i;
const COMPONENT = /\scomponent-from-global-scope\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
const NOT_MARKUP = /<!--[\s\S]*?-->|<script(?=[\s>])[^>]*>[\s\S]*?<\/script\s*>/gi;

const decode = (text) => text.replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;|&apos;/gi, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

export function previewSize(html) {
  const value = PROPS_VALUE.exec(PROPS.exec(html)?.[0] ?? '');
  try {
    const { width, height } = JSON.parse(decode(value[1] ?? value[2])).$preview;
    return { width: Number(width) > 0 ? Number(width) : SIZE.width, height: Number(height) > 0 ? Number(height) : SIZE.height };
  } catch {
    return { ...SIZE };
  }
}

// The names the screen and every screen it imports mount. They are read from the source, because the runtime may replace the tags.
export function componentNames(dir, screenPath, seen = new Set()) {
  if (seen.has(screenPath)) return [];
  seen.add(screenPath);
  const file = path.join(dir, screenPath);
  if (!fs.existsSync(file)) return [];
  const html = fs.readFileSync(file, 'utf8');
  const names = new Set();
  for (const [, double, single] of html.replace(NOT_MARKUP, '').matchAll(COMPONENT)) {
    const name = decode(double ?? single).trim();
    // A name with a hole is known only when the screen is drawn.
    if (name && !name.includes('{{')) names.add(name);
  }
  for (const imported of htmlReferences(html).imports) {
    const next = path.posix.join(path.posix.dirname(screenPath), `${imported}.dc.html`);
    if (!next.startsWith('../')) for (const name of componentNames(dir, next, seen)) names.add(name);
  }
  return [...names];
}
