// Reads a design system from its zip or folder: the tokens, the list of components, each one's preview and README. What holds
// tokens.json is the top of the system, so a zip with one folder around everything is read the same as the folder itself.

import fs from 'node:fs';
import path from 'node:path';
import { readZip } from '../../jois-story-plan/canvas-export/zip.mjs';
import { Unusable } from './export-screens.mjs';

const TOKENS = 'tokens.json';
const preview = (name) => `components/${name}/preview.html`;

// -> Map<path, () => Buffer> of a folder or a zip.
function filesOf(source) {
  try {
    if (fs.statSync(source).isDirectory()) {
      const names = fs.readdirSync(source, { recursive: true }).map((name) => name.split(path.sep).join('/'));
      return new Map(names.filter((name) => fs.statSync(path.join(source, name)).isFile()).map((name) => [name, () => fs.readFileSync(path.join(source, name))]));
    }
    const read = readZip(fs.readFileSync(source));
    if (read.ok) return read.entries;
    throw new Error(read.reason);
  } catch (error) {
    throw new Unusable(`${source} cannot be read as a design system: ${error.message}`);
  }
}

function json(files, name, source) {
  try {
    return JSON.parse(files.get(name)().toString('utf8').replace(/^\uFEFF/, ''));
  } catch (error) {
    throw new Unusable(`${name} of ${source} cannot be read: ${error.message}`);
  }
}

// -> { name, namespace, tokens, readme, components: [{ name, preview, readme }], others: [preview folders outside the list], files }
export function openDesignSystem(source) {
  const all = filesOf(source);
  const top = [...all.keys()].filter((name) => path.posix.basename(name) === TOKENS).sort((a, b) => a.split('/').length - b.split('/').length)[0];
  if (top === undefined) throw new Unusable(`${source} is not a design system: it holds no ${TOKENS}`);
  const prefix = top.slice(0, -TOKENS.length);
  const files = new Map([...all].filter(([name]) => name.startsWith(prefix)).map(([name, content]) => [name.slice(prefix.length), content]));
  const text = (name) => files.get(name)?.().toString('utf8') ?? null;

  const tokens = json(files, TOKENS, source);
  const manifest = files.has('manifest.json') ? json(files, 'manifest.json', source) : {};
  const folders = [...new Set([...files.keys()].map((name) => /^components\/([^/]+)\/(preview\.html|README\.md)$/.exec(name)?.[1]).filter(Boolean))].sort();
  // The system's own list says what a component is; a system without one has a folder for each.
  const listed = (manifest.components ?? []).map((c) => c.name ?? c).filter((name) => typeof name === 'string');
  const names = listed.length ? listed : folders;
  return {
    name: String(manifest.name ?? tokens.name ?? path.basename(source).replace(/\.zip$/i, '')),
    namespace: manifest.namespace ?? null,
    tokens,
    readme: text('README.md'),
    components: names.map((name) => ({ name, preview: files.has(preview(name)) ? preview(name) : null, readme: text(`components/${name}/README.md`) })),
    others: folders.filter((name) => !names.includes(name) && files.has(preview(name))),
    files,
  };
}
