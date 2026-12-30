// Which files of an export a screen needs: the ones it loads, and the ones those load. A file that only a script loads cannot be found
// by reading; the browser check reports it as missing.

import path from 'node:path';
import { cssReferences, htmlReferences, resolveReference } from './references.mjs';
import { privateLinks } from './private-links.mjs';

const SCREEN = /\.dc\.html$/i;
export const RUNTIME_SCRIPT = '_runtime/support.js';

// The stem of a screen, built the way claude.ai builds an artboard link.
export const stemOf = (screen) => screen.replace(SCREEN, '').replace(/[^\p{L}\p{N}_-]/gu, '-');

// -> Map<stem, [paths of the screens with that stem]>
export function screensByStem(entries) {
  const found = new Map();
  for (const name of [...entries.keys()].filter((n) => SCREEN.test(n)).sort()) {
    found.set(stemOf(name), [...(found.get(stemOf(name)) ?? []), name]);
  }
  return found;
}

function referencesOf(file, bytes) {
  const text = () => bytes.toString('utf8');
  if (/\.html?$/i.test(file)) return htmlReferences(text());
  if (/\.css$/i.test(file)) return { references: cssReferences(text()), imports: [] };
  return { references: [], imports: [] };
}

// -> { files: [paths, the screen included], problems: [sentence], refusals: [sentence] }
export function filesOfScreen(entries, screen) {
  const files = new Set();
  const problems = new Set();
  const refusals = [];
  const queue = [];
  const want = (name, from) => {
    if (!entries.has(name)) problems.add(`${from} loads ${name}, which is not in the export`);
    else if (!files.has(name)) {
      files.add(name);
      queue.push(name);
    }
  };
  want(screen, screen);
  // The whole runtime travels with a screen, also a part that only the runtime itself loads.
  for (const name of entries.keys()) if (name.startsWith('_runtime/')) want(name, screen);
  while (queue.length) {
    const file = queue.shift();
    const bytes = entries.get(file)();
    refusals.push(...privateLinks(file, bytes, (name) => entries.has(name)));
    // The types of the components document the settings of each one.
    const types = path.posix.join(path.posix.dirname(file), 'index.d.ts');
    if (path.posix.basename(file) === 'bundle.js' && entries.has(types)) want(types, file);
    const { references, imports } = referencesOf(file, bytes);
    for (const value of references) {
      const target = resolveReference(file, value);
      if (!target) continue;
      // A _blob/ reference that the export does not hold is already a refusal.
      if (target.outside) problems.add(`${file} loads ${value}, which is outside the folder`);
      else if (!target.path.startsWith('_blob/') || entries.has(target.path)) want(target.path, file);
    }
    for (const name of imports) {
      const target = path.posix.join(path.posix.dirname(file), `${name}.dc.html`);
      if (target.startsWith('../')) problems.add(`${file} imports ${name}, which is outside the folder`);
      else want(target, file);
    }
  }
  return { files: [...files], problems: [...problems], refusals };
}
