// The converted design system is kept beside the output, so that a second run with the same input takes it from there: the step takes
// minutes. Its key holds the design system's files, what the file held before it and the converter's own code, so that a change of any
// of them converts it anew.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const cacheDir = (out) => `${path.resolve(out)}.design-system`;

function codeHash(hash) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  for (const name of fs.readdirSync(here).filter((n) => n.endsWith('.mjs')).sort()) hash.update(name).update(fs.readFileSync(path.join(here, name)));
}

// `before` is what the file holds before the design system: its pages and notes. `runtime` may hold the React the previews use.
export function cacheKey({ system, before, runtime }) {
  const hash = crypto.createHash('sha256').update(JSON.stringify([system.name, before]));
  codeHash(hash);
  for (const [name, content] of system.files) hash.update(name).update(content());
  for (const [name, content] of runtime) if (name.startsWith('_runtime/')) hash.update(name).update(content());
  return hash.digest('hex');
}

// -> the saved step for this key, after copying its file to `output`; or null.
export function loadSystem(out, key, output) {
  try {
    const saved = JSON.parse(fs.readFileSync(path.join(cacheDir(out), 'system.json'), 'utf8'));
    if (saved.key !== key) return null;
    fs.copyFileSync(path.join(cacheDir(out), 'system.figcraft'), output);
    return saved.system;
  } catch {
    return null;
  }
}

export function saveSystem(out, key, file, system) {
  fs.mkdirSync(cacheDir(out), { recursive: true });
  fs.copyFileSync(file, path.join(cacheDir(out), 'system.figcraft'));
  fs.writeFileSync(path.join(cacheDir(out), 'system.json'), JSON.stringify({ key, system }));
}
